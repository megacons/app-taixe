import { useState, useEffect } from 'react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { ArrowPathIcon } from '@heroicons/react/24/outline';

const fmtDate = (s: string) => s ? s.split('-').reverse().join('/') : '—';
const fmtKm   = (v: number) => v > 1000 ? `${(v / 1000).toFixed(1)} km` : `${v} m`;

export default function GpsFuelPage() {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

  const [date,      setDate]      = useState(today);
  const [dateTo,    setDateTo]    = useState(today);
  const [beginTime, setBeginTime] = useState('00:00');
  const [endTime,   setEndTime]   = useState('23:59');
  const [plateFilter, setPlateFilter] = useState('');
  const [tab,       setTab]       = useState<'fuel' | 'realtime' | 'refuel'>('fuel');
  const [fuelData,  setFuelData]  = useState<any[]>([]);
  const [vehicles,  setVehicles]  = useState<any[]>([]);
  const [refuels,   setRefuels]   = useState<any[]>([]);
  const [loading,   setLoading]   = useState(false);
  const [syncing,   setSyncing]   = useState(false);

  // Danh sách biển số unique từ fuelData
  const plateOptions = Array.from(new Set(fuelData.map((r: any) => r.plate).filter(Boolean))).sort();

  const loadFuel = async () => {
    setLoading(true);
    try {
      if (date === dateTo) {
        // 1 ngày
        const res = await api.get('/adsun/fuel', { params: { date, beginTime, endTime } });
        setFuelData(res.data.data ?? []);
      } else {
        // Nhiều ngày: gọi từng ngày rồi gộp lại
        const start = new Date(date);
        const end   = new Date(dateTo);
        const days: string[] = [];
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          days.push(d.toLocaleDateString('en-CA'));
        }
        const results = await Promise.all(
          days.map(d => api.get('/adsun/fuel', { params: { date: d, beginTime, endTime } })
            .then(r => (r.data.data ?? []).map((item: any) => ({ ...item, date: d })))
            .catch(() => [])
          )
        );
        setFuelData(results.flat());
      }
    } catch { toast.error('Không lấy được dữ liệu nhiên liệu'); }
    finally { setLoading(false); }
  };

  const loadVehicles = async () => {
    setLoading(true);
    try {
      const res = await api.get('/adsun/vehicles');
      setVehicles(res.data.data ?? []);
    } catch { toast.error('Không lấy được dữ liệu xe'); }
    finally { setLoading(false); }
  };

  const loadRefuel = async () => {
    setLoading(true);
    try {
      const res = await api.get('/adsun/refuel', { params: { date } });
      setRefuels(res.data.data ?? []);
    } catch { toast.error('Không lấy được lịch sử đổ xăng'); }
    finally { setLoading(false); }
  };

  const syncNow = async () => {
    setSyncing(true);
    try {
      const res = await api.post('/adsun/sync', { date });
      toast.success(res.data.message);
      loadFuel();
    } catch { toast.error('Sync thất bại'); }
    finally { setSyncing(false); }
  };

  useEffect(() => {
    if (tab === 'fuel')     loadFuel();
    if (tab === 'realtime') loadVehicles();
    if (tab === 'refuel')   loadRefuel();
  }, [tab, date]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">📍 GPS & Nhiên liệu</h1>
          <p className="text-sm text-gray-500 mt-0.5">Đồng bộ từ Adsun GPS · Cập nhật mỗi giờ</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1">
            <input type="date" value={date} onChange={e => { setDate(e.target.value); if (e.target.value > dateTo) setDateTo(e.target.value); }}
              className="form-input text-sm" max={today} />
            <span className="text-gray-400">→</span>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
              className="form-input text-sm" min={date} max={today} />
          </div>
          <div className="flex items-center gap-1 bg-gray-100 rounded-lg px-2 py-1">
            <select value={beginTime} onChange={e => setBeginTime(e.target.value)}
              className="bg-transparent text-sm font-semibold text-gray-700 border-none outline-none cursor-pointer">
              {Array.from({length: 24}, (_, h) =>
                ['00','30'].map(m => `${String(h).padStart(2,'0')}:${m}`)
              ).flat().map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <span className="text-gray-400 mx-1">→</span>
            <select value={endTime} onChange={e => setEndTime(e.target.value)}
              className="bg-transparent text-sm font-semibold text-gray-700 border-none outline-none cursor-pointer">
              {Array.from({length: 24}, (_, h) =>
                ['00','30','59'].map(m => `${String(h).padStart(2,'0')}:${m}`)
              ).flat().map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          {/* Shortcuts */}
          <div className="flex gap-1">
            {[
              { label: 'Hôm nay', fn: () => { setDate(today); setDateTo(today); } },
              { label: '7 ngày', fn: () => { const d = new Date(); d.setDate(d.getDate()-6); setDate(d.toLocaleDateString('en-CA')); setDateTo(today); } },
              { label: '30 ngày', fn: () => { const d = new Date(); d.setDate(d.getDate()-29); setDate(d.toLocaleDateString('en-CA')); setDateTo(today); } },
            ].map(s => (
              <button key={s.label} onClick={s.fn}
                className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1.5 border border-gray-200 rounded-lg bg-white whitespace-nowrap">
                {s.label}
              </button>
            ))}
          </div>
          <button onClick={tab === 'fuel' ? loadFuel : tab === 'realtime' ? loadVehicles : loadRefuel}
            disabled={loading}
            className="btn-secondary text-sm px-4 py-2 flex items-center gap-1.5">
            <ArrowPathIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Xem
          </button>
          {plateOptions.length > 0 && (
            <select value={plateFilter} onChange={e => setPlateFilter(e.target.value)}
              className="form-select text-sm">
              <option value="">Tất cả xe ({plateOptions.length})</option>
              {plateOptions.map(p => <option key={p as string} value={p as string}>{p as string}</option>)}
            </select>
          )}          <button onClick={syncNow} disabled={syncing}
            className="btn-primary text-sm px-4 py-2 flex items-center gap-1.5">
            <ArrowPathIcon className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Đang sync...' : 'Sync ngay'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {[
          { key: 'fuel',     label: '⛽ Nhiên liệu & Km' },
          { key: 'realtime', label: '🟢 Realtime' },
          { key: 'refuel',   label: '🪣 Lịch sử đổ xăng' },
        ].map(t => (
          <button key={t.key}
            onClick={() => setTab(t.key as any)}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors ${
              tab === t.key ? 'bg-white shadow text-primary' : 'text-gray-500 hover:text-gray-700'
            }`}
          >{t.label}</button>
        ))}
      </div>

      {/* Tab: Nhiên liệu & Km theo ngày */}
      {tab === 'fuel' && (() => {
        const filteredFuel = plateFilter ? fuelData.filter((r: any) => r.plate === plateFilter) : fuelData;
        return (
        <div className="card p-0 overflow-x-auto">
          <div className="p-4 border-b">
            <h2 className="font-bold text-gray-900">
              Tổng hợp nhiên liệu {date === dateTo ? `ngày ${fmtDate(date)}` : `${fmtDate(date)} → ${fmtDate(dateTo)}`}
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">Nguồn: Adsun GPS · {filteredFuel.length} dòng · {beginTime} → {endTime}</p>
          </div>
          {loading ? (
            <div className="py-12 text-center text-gray-400">Đang tải...</div>
          ) : fuelData.length === 0 ? (
            <div className="py-12 text-center text-gray-400">
              <p className="text-3xl mb-2">⛽</p>
              <p>Chưa có dữ liệu — bấm Sync ngay</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  {[...(date !== dateTo ? ['Ngày'] : []), 'Biển số', 'Tài xế', 'Km GPS', 'NL đầu ngày', 'NL tiêu thụ', 'NL đổ thêm', 'Thời gian LV', 'Dung tích bình'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredFuel.map((row: any, i: number) => (
                  <tr key={i} className="hover:bg-gray-50">
                    {date !== dateTo && <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{fmtDate(row.date ?? date)}</td>}
                    <td className="px-4 py-3 font-bold text-primary">{row.plate}</td>
                    <td className="px-4 py-3 text-gray-700">{row.driver_names?.replace(/;$/, '') || '—'}</td>
                    <td className="px-4 py-3 font-semibold text-gray-900">{fmtKm(row.km_gps)}</td>
                    <td className="px-4 py-3 text-blue-600">{row.fuel_start?.toFixed(1)} L</td>
                    <td className="px-4 py-3 text-red-500 font-semibold">{row.fuel_consumed?.toFixed(1)} L</td>
                    <td className="px-4 py-3 text-emerald-600 font-semibold">
                      {row.fuel_added > 0 ? `+${row.fuel_added?.toFixed(1)} L` : '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {row.work_minutes > 0 ? `${Math.floor(row.work_minutes / 60)}h${row.work_minutes % 60}m` : '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-500">{row.tank_capacity} L</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50 border-t-2 border-gray-200 font-bold">
                <tr>
                  <td colSpan={date !== dateTo ? 3 : 2} className="px-4 py-3 text-gray-700">Tổng {filteredFuel.length} dòng</td>
                  <td className="px-4 py-3">{fmtKm(filteredFuel.reduce((s: number, r: any) => s + (r.km_gps ?? 0), 0))}</td>
                  <td className="px-4 py-3 text-blue-600">{filteredFuel.reduce((s: number, r: any) => s + (r.fuel_start ?? 0), 0).toFixed(1)} L</td>
                  <td className="px-4 py-3 text-red-500">{filteredFuel.reduce((s: number, r: any) => s + (r.fuel_consumed ?? 0), 0).toFixed(1)} L</td>
                  <td className="px-4 py-3 text-emerald-600">{filteredFuel.reduce((s: number, r: any) => s + (r.fuel_added ?? 0), 0).toFixed(1)} L</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          )}
        </div>
        );
      })()}

      {/* Tab: Realtime */}
      {tab === 'realtime' && (
        <div className="card p-0 overflow-x-auto">
          <div className="p-4 border-b flex items-center justify-between">
            <div>
              <h2 className="font-bold text-gray-900">Trạng thái xe thời gian thực</h2>
              <p className="text-xs text-gray-400 mt-0.5">{vehicles.length} xe · Dữ liệu GPS live</p>
            </div>
            <button onClick={loadVehicles} className="text-sm text-primary hover:underline flex items-center gap-1">
              <ArrowPathIcon className="w-4 h-4" /> Làm mới
            </button>
          </div>
          {loading ? (
            <div className="py-12 text-center text-gray-400">Đang tải...</div>
          ) : vehicles.length === 0 ? (
            <div className="py-12 text-center text-gray-400">
              <p className="text-3xl mb-2">🚛</p><p>Không có dữ liệu</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
              {vehicles.map((v, i) => (
                <div key={i} className="border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-bold text-primary text-lg">{v.plate}</span>
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
                      v.speed > 0 ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                    }`}>
                      {v.speed > 0 ? `🟢 ${v.speed} km/h` : '⚫ Dừng'}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Mức xăng hiện tại</span>
                      <span className="font-semibold text-amber-600">⛽ {v.fuel_current?.toFixed(1)} L</span>
                    </div>
                    {/* Thanh xăng */}
                    <div className="w-full bg-gray-100 rounded-full h-2">
                      <div className="bg-amber-400 h-2 rounded-full transition-all"
                        style={{ width: `${Math.min(100, (v.fuel_current / 300) * 100)}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Lịch sử đổ xăng */}
      {tab === 'refuel' && (
        <div className="card p-0 overflow-x-auto">
          <div className="p-4 border-b">
            <h2 className="font-bold text-gray-900">Lịch sử đổ xăng ngày {fmtDate(date)}</h2>
            <p className="text-xs text-gray-400 mt-0.5">{refuels.length} lần đổ</p>
          </div>
          {loading ? (
            <div className="py-12 text-center text-gray-400">Đang tải...</div>
          ) : refuels.length === 0 ? (
            <div className="py-12 text-center text-gray-400">
              <p className="text-3xl mb-2">🪣</p><p>Không có lịch sử đổ xăng</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  {['Biển số', 'Tài xế', 'Thời gian', 'Trước', 'Sau', 'Đổ thêm', 'Địa điểm'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {refuels.map((r, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-bold text-primary">{r.plate}</td>
                    <td className="px-4 py-3 text-gray-700">{r.driver || '—'}</td>
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                      {r.time ? new Date(r.time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—'}
                    </td>
                    <td className="px-4 py-3 text-blue-600">{r.fuel_before?.toFixed(1)} L</td>
                    <td className="px-4 py-3 text-emerald-600">{r.fuel_after?.toFixed(1)} L</td>
                    <td className="px-4 py-3 font-bold text-amber-600">+{r.fuel_added?.toFixed(1)} L</td>
                    <td className="px-4 py-3 text-gray-500 text-xs max-w-[200px] truncate" title={r.location}>{r.location || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
