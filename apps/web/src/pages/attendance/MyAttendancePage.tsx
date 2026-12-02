import { useState, useEffect } from 'react';
import { format, parseISO } from 'date-fns';
import { vi } from 'date-fns/locale';
import api from '@/lib/api';

const fmtTime = (iso?: string | null) => {
  if (!iso) return null;
  return new Date(iso).toLocaleTimeString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false,
  });
};

const fmtDuration = (cin: any, cout: any) => {
  if (!cin || !cout) return null;
  const mins = Math.round((new Date(cout).getTime() - new Date(cin).getTime()) / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}g${m}p` : `${m} phút`;
};

export default function MyAttendancePage() {
  const now = new Date();
  const [month, setMonth] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  );
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get('/attendance/list', { params: { month } });
        setData(res.data.data);
      } catch (_) {}
      finally { setLoading(false); }
    };
    load();
  }, [month]);

  const list: any[] = data?.list ?? [];
  const summary = data?.summary;

  // Tạo đủ ngày trong tháng
  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const allDays = Array.from({ length: daysInMonth }, (_, i) => {
    const d = String(i + 1).padStart(2, '0');
    return `${month}-${d}`;
  });

  const recMap = Object.fromEntries(list.map(r => [r.date, r]));

  const getStatusInfo = (rec: any, dateStr: string) => {
    const today = new Date().toISOString().slice(0, 10);
    const dow = new Date(dateStr).getDay(); // 0=CN, 6=T7
    const isWeekend = dow === 0 || dow === 6;
    if (isWeekend) return { label: 'Nghỉ', color: 'bg-gray-50 text-gray-400', icon: '—' };

    if (!rec) {
      if (dateStr > today) return { label: '', color: 'bg-white text-gray-300', icon: '' };
      return { label: 'Chưa chấm', color: 'bg-gray-100 text-gray-400', icon: '?' };
    }

    const sessions = rec.sessions?.length > 0 ? rec.sessions : [];
    const hasIn  = sessions.some((s: any) => s.check_in_time)  || !!rec.check_in_time;
    const hasOut = sessions.some((s: any) => s.check_out_time) || !!rec.check_out_time;

    if (hasIn && hasOut) return { label: 'Đủ công', color: 'bg-green-50 text-green-700', icon: '✓' };
    if (hasIn && !hasOut) {
      if (dateStr < today) return { label: 'Thiếu ra', color: 'bg-red-50 text-red-600', icon: '!' };
      return { label: 'Đang làm', color: 'bg-yellow-50 text-yellow-600', icon: '→' };
    }
    if (!hasIn && hasOut) return { label: 'Thiếu vào', color: 'bg-orange-50 text-orange-600', icon: '!' };
    return { label: 'Vắng', color: 'bg-red-100 text-red-700', icon: '✗' };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Chấm công của tôi</h1>
          <p className="text-sm text-gray-500 mt-0.5">Lịch sử chấm công theo tháng</p>
        </div>
        <input
          type="month" value={month}
          onChange={e => setMonth(e.target.value)}
          className="form-input text-sm py-1.5 w-40"
        />
      </div>

      {/* Tổng quan tháng */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Ngày có mặt', value: summary.work_days, unit: 'ngày', color: 'text-green-600', bg: 'bg-green-50' },
            { label: 'Tổng giờ làm', value: `${Math.floor(summary.total_hours)}g${Math.round((summary.total_hours % 1) * 60)}p`, unit: '', color: 'text-blue-600', bg: 'bg-blue-50' },
            { label: 'Đi trễ', value: `${summary.late_in_h}g${summary.late_in_m}p`, unit: '', color: 'text-orange-600', bg: 'bg-orange-50' },
            { label: 'Quên chấm', value: summary.forgot_checkin + summary.forgot_checkout + summary.forgot_both, unit: 'lần', color: 'text-red-600', bg: 'bg-red-50' },
          ].map(s => (
            <div key={s.label} className={`card ${s.bg}`}>
              <p className="text-xs text-gray-500 mb-1">{s.label}</p>
              <p className={`text-xl font-bold ${s.color}`}>
                {s.value}{s.unit ? <span className="text-sm font-normal ml-1">{s.unit}</span> : ''}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Lịch tháng */}
      {loading ? (
        <div className="card">
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 35 }).map((_, i) => (
              <div key={i} className="h-16 bg-gray-50 rounded-lg animate-pulse" />
            ))}
          </div>
        </div>
      ) : (
        <div className="card">
          {/* Tiêu đề ngày trong tuần */}
          <div className="grid grid-cols-7 gap-1 mb-2">
            {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(d => (
              <div key={d} className="text-center text-xs font-semibold text-gray-400 py-1">{d}</div>
            ))}
          </div>

          {/* Grid ngày */}
          <div className="grid grid-cols-7 gap-1">
            {/* Padding ngày đầu tháng */}
            {Array.from({ length: (() => {
              const dow = new Date(y, m - 1, 1).getDay();
              return dow === 0 ? 6 : dow - 1;
            })() }).map((_, i) => <div key={`pad-${i}`} />)}

            {allDays.map(dateStr => {
              const rec = recMap[dateStr];
              const day = parseInt(dateStr.split('-')[2]);
              const isToday = dateStr === new Date().toISOString().slice(0, 10);
              const status = getStatusInfo(rec, dateStr);

              const sessions = rec?.sessions?.length > 0 ? rec.sessions
                : rec?.check_in_time ? [{ check_in_time: rec.check_in_time, check_out_time: rec.check_out_time }]
                : [];

              return (
                <div key={dateStr}
                  className={`rounded-lg p-1.5 min-h-[64px] border transition-colors ${status.color} ${
                    isToday ? 'ring-2 ring-primary ring-offset-1' : 'border-transparent'
                  }`}>
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-xs font-bold ${isToday ? 'text-primary' : ''}`}>{day}</span>
                    {status.icon && <span className="text-xs">{status.icon}</span>}
                  </div>
                  {sessions.length > 0 && (
                    <div className="space-y-0.5">
                      {sessions.slice(0, 2).map((s: any, i: number) => (
                        <div key={i} className="text-[10px] leading-tight">
                          {fmtTime(s.check_in_time) && (
                            <span className="text-green-700">▲{fmtTime(s.check_in_time)}</span>
                          )}
                          {fmtTime(s.check_out_time) && (
                            <span className="text-red-600 ml-0.5">▼{fmtTime(s.check_out_time)}</span>
                          )}
                        </div>
                      ))}
                      {/* Tổng thời gian */}
                      {sessions[0]?.check_in_time && sessions[sessions.length-1]?.check_out_time && (
                        <div className="text-[9px] text-gray-500 font-medium">
                          {fmtDuration(sessions[0].check_in_time, sessions[sessions.length-1].check_out_time)}
                        </div>
                      )}
                    </div>
                  )}
                  {status.label && sessions.length === 0 && (
                    <p className="text-[10px] mt-0.5 opacity-70">{status.label}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Danh sách chi tiết */}
      {list.length > 0 && (
        <div className="card p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100">
            <h2 className="font-semibold text-gray-900 text-sm">Chi tiết từng ngày</h2>
          </div>
          <div className="divide-y divide-gray-50">
            {[...list].sort((a, b) => b.date.localeCompare(a.date)).map(rec => {
              const sessions = rec.sessions?.length > 0 ? rec.sessions
                : rec.check_in_time ? [{ check_in_time: rec.check_in_time, check_out_time: rec.check_out_time }]
                : [];
              const status = getStatusInfo(rec, rec.date);
              return (
                <div key={rec.date} className="px-4 py-3 flex items-center gap-4">
                  <div className="w-20 flex-shrink-0">
                    <p className="text-sm font-semibold text-gray-900">
                      {format(parseISO(rec.date), 'dd/MM', { locale: vi })}
                    </p>
                    <p className="text-xs text-gray-400">
                      {format(parseISO(rec.date), 'EEEE', { locale: vi })}
                    </p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${status.color}`}>
                    {status.label}
                  </span>
                  <div className="flex-1 flex flex-wrap gap-3">
                    {sessions.map((s: any, i: number) => (
                      <div key={i} className="text-sm text-gray-600 flex items-center gap-1.5">
                        {sessions.length > 1 && <span className="text-xs text-gray-400">Ca {i+1}:</span>}
                        <span className="text-green-700 font-medium">{fmtTime(s.check_in_time) ?? '--:--'}</span>
                        <span className="text-gray-300">→</span>
                        <span className="text-red-600 font-medium">{fmtTime(s.check_out_time) ?? '--:--'}</span>
                        {s.check_in_time && s.check_out_time && (
                          <span className="text-xs text-gray-400">({fmtDuration(s.check_in_time, s.check_out_time)})</span>
                        )}
                      </div>
                    ))}
                  </div>
                  {rec.note && (
                    <p className="text-xs text-gray-400 italic flex-shrink-0 max-w-[160px] truncate">{rec.note}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
