/**
 * TripReconcilePage — Đối chiếu Excel vs hệ thống
 *
 * Luồng:
 * 1. Upload file .xlsx (cột: STT, Ngày giờ, Tài xế, Xe, Vật liệu, Khối lượng,
 *    Nơi lấy, Nơi đổ, Ghi chú, Trạng thái, Tăng ca)
 * 2. Parse → lấy tháng/năm từ dòng đầu
 * 3. Fetch tất cả chuyến trong tháng đó từ API
 * 4. Ghép theo: ngày + tài xế + vật liệu + nơi lấy + nơi đổ (normalize)
 * 5. Hiển thị: tổng quan + 3 nhóm (khớp / chỉ trong file / chỉ trong hệ thống)
 */

import { useState, useCallback } from 'react';
import { ArrowUpTrayIcon, DocumentMagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline';
import ExcelJS from 'exceljs';
import api from '@/lib/api';
import toast from 'react-hot-toast';

/* ── types ── */
interface ExcelRow {
  stt:        number;
  date:       string;        // 'YYYY-MM-DD'
  dateLabel:  string;        // hiển thị '30/11/2026'
  driver:     string;
  vehicle:    string;
  material:   string;
  quantity:   string;
  pickup:     string;
  drop:       string;
  note:       string;
  status:     string;
  is_overtime: boolean;
  key:        string;        // composite key để ghép
}

interface SystemTrip {
  _id:              string;
  trip_date:        string;
  material_name:    string;
  pickup_location:  string;
  drop_location:    string;
  is_overtime:      boolean;
  trip_number:      number;
  quantity:         number | null;
  note:             string;
  driver_id:        { full_name: string } | null;
  vehicle_id:       { license_plate: string } | null;
  key:              string;
}

type MatchStatus = 'matched' | 'only_excel' | 'only_system';

interface MatchRow {
  status:    MatchStatus;
  excel?:    ExcelRow;
  system?:   SystemTrip;
}

/* ── helpers ── */
const normalize = (s: string) =>
  (s ?? '').toLowerCase().replace(/\s+/g, ' ').trim()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Lấy từ cuối (tên riêng) — file dùng "Phượng", hệ thống dùng "Nguyễn Đức Phượng"
const lastName = (s: string) => {
  const parts = normalize(s).split(' ').filter(Boolean);
  return parts[parts.length - 1] ?? normalize(s);
};

// Key ghép: ngày + tên tài xế (từ cuối)
const makeKey = (date: string, driver: string, _m: string, _p: string, _d: string) =>
  [date, lastName(driver)].join('||');

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' });
};

const STATUS_COLOR: Record<MatchStatus, string> = {
  matched:     'bg-emerald-50 border-emerald-200',
  only_excel:  'bg-yellow-50 border-yellow-200',
  only_system: 'bg-blue-50 border-blue-200',
};
const STATUS_BADGE: Record<MatchStatus, { label: string; cls: string }> = {
  matched:     { label: '✓ Khớp',           cls: 'bg-emerald-100 text-emerald-700' },
  only_excel:  { label: '⚠ Chỉ trong file', cls: 'bg-yellow-100 text-yellow-700' },
  only_system: { label: '⚠ Chỉ trong hệ thống', cls: 'bg-blue-100 text-blue-700' },
};

/* ── component ── */
export default function TripReconcilePage() {
  const [dragging,  setDragging]  = useState(false);
  const [fileName,  setFileName]  = useState('');
  const [loading,   setLoading]   = useState(false);
  const [result,    setResult]    = useState<{
    month: number; year: number;
    rows: MatchRow[];
    excelTotal: number; sysTotal: number;
    matchedCount: number; onlyExcel: number; onlySystem: number;
    excelOT: number; sysOT: number;
  } | null>(null);
  const [filter, setFilter] = useState<'all' | MatchStatus>('all');
  const [driverFilter, setDriverFilter] = useState('');
  const [dateFrom, setDateFrom]     = useState('');
  const [dateTo, setDateTo]         = useState('');
  const [materialFilter, setMaterialFilter] = useState('');
  const [pickupFilter, setPickupFilter]     = useState('');
  const [dropFilter, setDropFilter]         = useState('');

  // Danh sách tài xế / vật liệu / nơi lấy / nơi đổ unique từ result
  const uniqueDrivers   = result ? [...new Set(result.rows.map(r => r.excel?.driver ?? r.system?.driver_id?.full_name ?? '').filter(Boolean))].sort() : [];
  const uniqueMaterials = result ? [...new Set(result.rows.map(r => r.excel?.material ?? r.system?.material_name ?? '').filter(Boolean))].sort() : [];
  const uniquePickups   = result ? [...new Set(result.rows.map(r => r.excel?.pickup ?? r.system?.pickup_location ?? '').filter(Boolean))].sort() : [];
  const uniqueDrops     = result ? [...new Set(result.rows.map(r => r.excel?.drop ?? r.system?.drop_location ?? '').filter(Boolean))].sort() : [];

  const clearFilters = () => { setFilter('all'); setDriverFilter(''); setDateFrom(''); setDateTo(''); setMaterialFilter(''); setPickupFilter(''); setDropFilter(''); };

  /* ── parse Excel — format bảng theo dõi cát ── */
  const parseExcel = async (file: File): Promise<ExcelRow[]> => {
    const buf = await file.arrayBuffer();
    const wb  = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    const rows: ExcelRow[] = [];

    for (const ws of wb.worksheets) {
      let sttCounter = 0;

      // Scan từng dòng để tìm header rồi đọc data phía dưới
      // Header nhận biết: có cả 'bsx' và 'số chuyến'
      let headerRowIdx = -1;
      let colNgay = -1, colBsx = -1, colTaixe = -1, colNoiLay = -1;
      let colHang = -1, colSoChuyen = -1, colGiaoCT = -1;

      ws.eachRow((row, ri) => {
        const cells = row.values as any[];
        const vals  = cells.map(c => String(c ?? '').toLowerCase().trim());

        // Tìm header: dòng có 'bsx' VÀ 'số chuyến'
        const hasBsx      = vals.some(v => v === 'bsx');
        const hasSoChuyen = vals.some(v => v === 'số chuyến' || v === 'so chuyen');
        if (!hasBsx || !hasSoChuyen) return;

        // Nếu tìm thấy header mới → reset cột
        headerRowIdx = ri;
        colNgay = colBsx = colTaixe = colNoiLay = colHang = colSoChuyen = colGiaoCT = -1;

        vals.forEach((v, i) => {
          if (v === 'ngày' || v === 'ngay')                                            colNgay     = i;
          else if (v === 'bsx')                                                         colBsx      = i;
          else if (v.includes('tên tài xế') || v.includes('ten tai xe') || v === 'tên tài xế') colTaixe = i;
          else if (v.includes('nơi lấy') || v.includes('noi lay'))                     colNoiLay   = i;
          else if (v.includes('tên hàng') || v.includes('ten hang'))                   colHang     = i;
          else if (v === 'số chuyến' || v === 'so chuyen')                             colSoChuyen = i;
          else if (v.includes('giao công trình') || v.includes('giao cong trinh'))     colGiaoCT   = i;
        });

        // Fallback theo thứ tự mặc định nếu không match được
        // T5-6: Ngày(1) BSX(2) TàiXế(3) NơiLấy(4) TênHàng(5) SốChuyến(6) ... GiaoCT(11)
        // T7+:  Ngày(1) BSX(2) Ngày/Đêm(3) TàiXế(4) NơiLấy(5) TênHàng(6) SốChuyến(7) ... GiaoCT(12)
        if (colNgay     === -1) colNgay     = 1;
        if (colBsx      === -1) colBsx      = 2;
        if (colTaixe    === -1) colTaixe    = vals.indexOf('ngày/đêm') !== -1 ? 4 : 3;
        if (colNoiLay   === -1) colNoiLay   = colTaixe + 1;
        if (colHang     === -1) colHang     = colTaixe + 2;
        if (colSoChuyen === -1) colSoChuyen = colTaixe + 3;
        if (colGiaoCT   === -1) colGiaoCT   = colSoChuyen + 5;
      });

      if (headerRowIdx === -1) continue;

      // Đọc lại từ đầu để xử lý nhiều block header (nhiều tháng trong 1 sheet)
      let curHeader = -1;
      let cN = -1, cB = -1, cT = -1, cNL = -1, cH = -1, cSC = -1, cGCT = -1;

      ws.eachRow((row, ri) => {
        const cells = row.values as any[];
        const vals  = cells.map(c => String(c ?? '').toLowerCase().trim());

        // Phát hiện header mới
        if (vals.some(v => v === 'bsx') && vals.some(v => v === 'số chuyến' || v === 'so chuyen')) {
          curHeader = ri;
          cN = cB = cT = cNL = cH = cSC = cGCT = -1;
          vals.forEach((v, i) => {
            if (v === 'ngày' || v === 'ngay')                                            cN   = i;
            else if (v === 'bsx')                                                         cB   = i;
            else if (v.includes('tên tài xế') || v === 'tên tài xế')                    cT   = i;
            else if (v.includes('nơi lấy'))                                              cNL  = i;
            else if (v.includes('tên hàng'))                                             cH   = i;
            else if (v === 'số chuyến')                                                  cSC  = i;
            else if (v.includes('giao công trình'))                                      cGCT = i;
          });
          // Fallback
          if (cN   === -1) cN   = 1;
          if (cB   === -1) cB   = 2;
          if (cT   === -1) cT   = vals.includes('ngày/đêm') ? 4 : 3;
          if (cNL  === -1) cNL  = cT + 1;
          if (cH   === -1) cH   = cT + 2;
          if (cSC  === -1) cSC  = cT + 3;
          if (cGCT === -1) cGCT = cSC + 5;
          return;
        }

        if (curHeader === -1) return; // chưa gặp header
        if (ri <= curHeader) return;

        // Parse ngày
        const rawDate = cells[cN];
        if (!rawDate) return;
        let dateStr = '', dateLabel = '';

        if (rawDate instanceof Date) {
          const y  = rawDate.getFullYear();
          const mo = rawDate.getMonth() + 1;
          const d  = rawDate.getDate();
          dateStr   = `${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
          dateLabel = `${String(d).padStart(2,'0')}/${String(mo).padStart(2,'0')}/${y}`;
        } else if (typeof rawDate === 'string') {
          // M/D/YY hoặc D/M/YY — file dùng M/D (kiểu US)
          const m = rawDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
          if (m) {
            let [, a, b, y] = m;
            if (y.length === 2) y = '20' + y;
            // a > 12 → a là ngày (D/M), ngược lại M/D
            const [mo, day] = parseInt(a) > 12 ? [b, a] : [a, b];
            dateStr   = `${y}-${mo.padStart(2,'0')}-${day.padStart(2,'0')}`;
            dateLabel = `${day.padStart(2,'0')}/${mo.padStart(2,'0')}/${y}`;
          }
        }
        if (!dateStr) return;

        const driver   = String(cells[cT]   ?? '').trim();
        const vehicle  = String(cells[cB]   ?? '').trim();
        const pickup   = String(cells[cNL]  ?? '').trim();
        const material = String(cells[cH]   ?? '').trim();
        const drop     = String(cells[cGCT] ?? '').trim();
        const scRaw    = cells[cSC];
        const soChuyen = Number(scRaw);

        // Bỏ qua dòng không có dữ liệu hợp lệ
        if (!driver || !dateStr) return;
        if (!scRaw && scRaw !== 0) return;
        if (isNaN(soChuyen) || soChuyen <= 0) return;

        // Mỗi dòng = soChuyen chuyến → tạo soChuyen ExcelRow
        for (let i = 0; i < soChuyen; i++) {
          sttCounter++;
          rows.push({
            stt: sttCounter,
            date: dateStr, dateLabel,
            driver, vehicle, material, pickup, drop,
            quantity: String(cells[cSC + 1] ?? ''),
            note: '', status: 'Hoàn thành', is_overtime: false,
            key: makeKey(dateStr, driver, material, pickup, drop),
          });
        }
      });
    }

    return rows;
  };

  /* ── fetch system trips for all months in excel ── */
  const fetchSystemTrips = async (months: {month: number, year: number}[]): Promise<SystemTrip[]> => {
    const all: SystemTrip[] = [];
    // Fetch song song tất cả tháng
    await Promise.all(months.map(async ({ month, year }) => {
      try {
        const res = await api.get('/trips', { params: { month, year, limit: 2000, sort: 'trip_date' } });
        const raw: any[] = res.data?.data?.trips ?? [];
        raw.forEach(t => {
          const d  = new Date(t.trip_date);
          const vn = new Date(d.getTime() + 7*3600*1000);
          const dateStr = `${vn.getUTCFullYear()}-${String(vn.getUTCMonth()+1).padStart(2,'0')}-${String(vn.getUTCDate()).padStart(2,'0')}`;
          const driverName = t.driver_id?.full_name ?? '';
          const key = makeKey(dateStr, driverName, t.material_name ?? '', t.pickup_location ?? '', t.drop_location ?? '');
          all.push({ ...t, key } as SystemTrip);
        });
      } catch (_) {}
    }));
    return all;
  };

  /* ── reconcile ── */
  const reconcile = (excelRows: ExcelRow[], sysTrips: SystemTrip[]): MatchRow[] => {
    // Dùng multimap vì có thể nhiều dòng cùng key (trùng ngày+tài xế+vật liệu+nơi)
    const excelMap  = new Map<string, ExcelRow[]>();
    const systemMap = new Map<string, SystemTrip[]>();

    excelRows.forEach(r => {
      if (!excelMap.has(r.key)) excelMap.set(r.key, []);
      excelMap.get(r.key)!.push(r);
    });
    sysTrips.forEach(t => {
      if (!systemMap.has(t.key)) systemMap.set(t.key, []);
      systemMap.get(t.key)!.push(t);
    });

    const rows: MatchRow[] = [];
    const allKeys = new Set([...excelMap.keys(), ...systemMap.keys()]);

    allKeys.forEach(key => {
      const exList  = excelMap.get(key)  ?? [];
      const syList  = systemMap.get(key) ?? [];
      const maxLen  = Math.max(exList.length, syList.length);

      for (let i = 0; i < maxLen; i++) {
        const ex = exList[i];
        const sy = syList[i];
        if (ex && sy)      rows.push({ status: 'matched',     excel: ex, system: sy });
        else if (ex && !sy) rows.push({ status: 'only_excel',  excel: ex });
        else                rows.push({ status: 'only_system', system: sy });
      }
    });

    // Sắp xếp theo ngày
    rows.sort((a, b) => {
      const da = a.excel?.date ?? a.system?.trip_date?.slice(0, 10) ?? '';
      const db = b.excel?.date ?? b.system?.trip_date?.slice(0, 10) ?? '';
      return da.localeCompare(db);
    });

    return rows;
  };

  /* ── process file ── */
  const processFile = useCallback(async (file: File) => {
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      toast.error('Chỉ hỗ trợ file .xlsx / .xls'); return;
    }
    setLoading(true);
    setResult(null);
    setFileName(file.name);
    try {
      const excelRows = await parseExcel(file);
      if (excelRows.length === 0) { toast.error('File không có dữ liệu'); setLoading(false); return; }

      // Lấy tất cả tháng/năm unique từ file
      const monthSet = new Map<string, {month: number, year: number}>();
      excelRows.forEach(r => {
        if (!r.date) return;
        const [y, m] = r.date.split('-').map(Number);
        if (y && m) monthSet.set(`${y}-${m}`, { month: m, year: y });
      });
      const months = [...monthSet.values()];
      if (months.length === 0) { toast.error('Không đọc được ngày tháng từ file'); setLoading(false); return; }

      // Debug: log sample rows
      const sample = excelRows.slice(0, 3);
      console.log('[Reconcile] Excel rows:', excelRows.length, '| months:', months.map(m => `T${m.month}/${m.year}`).join(', '));
      console.log('[Reconcile] Sample:', JSON.stringify(sample.map(r => ({ date: r.date, driver: r.driver, key: r.key }))));

      // Lấy tháng đầu tiên để hiển thị summary
      const firstMonth = months.sort((a, b) => a.year !== b.year ? a.year - b.year : a.month - b.month)[0];

      toast.loading(`Đang tải ${months.length} tháng từ hệ thống...`, { id: 'fetch' });
      const sysTrips = await fetchSystemTrips(months);
      toast.dismiss('fetch');
      console.log('[Reconcile] System trips:', sysTrips.length, '| sample keys:', sysTrips.slice(0,3).map(t => t.key));

      const rows     = reconcile(excelRows, sysTrips);
      const matched   = rows.filter(r => r.status === 'matched').length;
      const onlyExcel = rows.filter(r => r.status === 'only_excel').length;
      const onlySys   = rows.filter(r => r.status === 'only_system').length;

      setResult({
        month: firstMonth.month, year: firstMonth.year, rows,
        excelTotal: excelRows.length,
        sysTotal:   sysTrips.length,
        matchedCount: matched,
        onlyExcel,
        onlySystem: onlySys,
        excelOT: excelRows.filter(r => r.is_overtime).length,
        sysOT:   sysTrips.filter(t => t.is_overtime).length,
      });
      toast.success(`Đối chiếu hoàn tất — ${months.length} tháng`);
    } catch (e: any) {
      toast.error('Lỗi xử lý file: ' + (e?.message ?? 'unknown'));
    } finally {
      setLoading(false);
    }
  }, []);

  /* ── drag & drop ── */
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  };
  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = '';
  };

  /* ── filtered rows ── */
  const displayed = (result?.rows ?? []).filter(r => {
    if (filter !== 'all' && r.status !== filter) return false;
    // Tài xế
    if (driverFilter) {
      const name = r.excel?.driver ?? r.system?.driver_id?.full_name ?? '';
      if (!name.toLowerCase().includes(driverFilter.toLowerCase())) return false;
    }
    // Ngày từ
    const dateKey = r.excel?.date ?? r.system?.trip_date?.slice(0, 10) ?? '';
    if (dateFrom && dateKey < dateFrom) return false;
    if (dateTo   && dateKey > dateTo)   return false;
    // Vật liệu
    if (materialFilter) {
      const mat = r.excel?.material ?? r.system?.material_name ?? '';
      if (!mat.toLowerCase().includes(materialFilter.toLowerCase())) return false;
    }
    // Nơi lấy
    if (pickupFilter) {
      const pk = r.excel?.pickup ?? r.system?.pickup_location ?? '';
      if (!pk.toLowerCase().includes(pickupFilter.toLowerCase())) return false;
    }
    // Nơi đổ
    if (dropFilter) {
      const dp = r.excel?.drop ?? r.system?.drop_location ?? '';
      if (!dp.toLowerCase().includes(dropFilter.toLowerCase())) return false;
    }
    return true;
  });

  /* ── render ── */
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-gray-900">Đối chiếu Excel</h2>
        <p className="text-sm text-gray-500 mt-1">
          Upload file Excel danh sách chuyến để so sánh với dữ liệu hệ thống
        </p>
      </div>

      {/* Upload zone */}
      <div
        className={`relative border-2 border-dashed rounded-xl p-10 text-center transition-all cursor-pointer
          ${dragging ? 'border-primary bg-primary/5 scale-[1.01]' : 'border-gray-300 hover:border-primary/60 hover:bg-gray-50'}`}
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => document.getElementById('reconcile-file-input')?.click()}
      >
        <input id="reconcile-file-input" type="file" accept=".xlsx,.xls" className="hidden" onChange={onFileChange} />
        <ArrowUpTrayIcon className="w-10 h-10 text-gray-400 mx-auto mb-3" />
        {loading ? (
          <p className="text-gray-600 font-medium animate-pulse">Đang xử lý {fileName}…</p>
        ) : fileName && result ? (
          <p className="text-gray-700 font-medium">📄 {fileName} — <span className="text-primary">Upload file mới để đối chiếu lại</span></p>
        ) : (
          <>
            <p className="text-gray-700 font-semibold">Kéo thả hoặc nhấn để chọn file Excel</p>
            <p className="text-xs text-gray-400 mt-1">Hỗ trợ .xlsx · Format 1: STT, Ngày giờ, Tài xế, Xe, Vật liệu, Nơi lấy, Nơi đổ · Format 2: Ngày, BSX, Tài xế, Nơi lấy, Tên hàng, Số chuyến...</p>
          </>
        )}
      </div>

      {/* Results */}
      {result && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <SummaryCard label="Tháng đối chiếu" value={`T${result.month}/${result.year}`} sub="" color="text-gray-900" />
            <SummaryCard label="Chuyến trong file" value={result.excelTotal} sub={`${result.excelOT} tăng ca`} color="text-primary" />
            <SummaryCard label="Chuyến hệ thống" value={result.sysTotal} sub={`${result.sysOT} tăng ca`} color="text-primary" />
            <SummaryCard
              label="Chênh lệch"
              value={Math.abs(result.excelTotal - result.sysTotal)}
              sub={result.excelTotal === result.sysTotal ? '✓ Số lượng khớp' : `File ${result.excelTotal > result.sysTotal ? 'nhiều hơn' : 'ít hơn'} hệ thống`}
              color={result.excelTotal === result.sysTotal ? 'text-emerald-600' : 'text-red-500'}
            />
          </div>

          {/* OT summary */}
          <div className="grid grid-cols-3 gap-4">
            <StatCard icon="✓" label="Chuyến khớp"           value={result.matchedCount}  cls="border-emerald-200 bg-emerald-50 text-emerald-700" />
            <StatCard icon="⚠" label="Chỉ trong file Excel"  value={result.onlyExcel}     cls="border-yellow-200 bg-yellow-50 text-yellow-700" />
            <StatCard icon="⚠" label="Chỉ trong hệ thống"   value={result.onlySystem}    cls="border-blue-200 bg-blue-50 text-blue-700" />
          </div>

          {/* OT detail */}
          <div className="card p-4 flex flex-wrap gap-6 items-center">
            <div className="text-sm text-gray-600">
              <span className="font-semibold text-gray-900">Tăng ca Excel:</span>
              <span className={`ml-2 font-bold text-lg ${result.excelOT === result.sysOT ? 'text-emerald-600' : 'text-red-500'}`}>{result.excelOT}</span>
            </div>
            <div className="text-sm text-gray-600">
              <span className="font-semibold text-gray-900">Tăng ca hệ thống:</span>
              <span className={`ml-2 font-bold text-lg ${result.excelOT === result.sysOT ? 'text-emerald-600' : 'text-red-500'}`}>{result.sysOT}</span>
            </div>
            {result.excelOT !== result.sysOT && (
              <span className="text-sm text-red-500 font-medium">
                ⚠ Lệch {Math.abs(result.excelOT - result.sysOT)} chuyến tăng ca
              </span>
            )}
            {result.excelOT === result.sysOT && (
              <span className="text-sm text-emerald-600 font-medium">✓ Tăng ca khớp nhau</span>
            )}
          </div>

          {/* Filters */}
          <div className="card p-4 space-y-3">
            {/* Hàng 1: tab trạng thái */}
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
                {(['all', 'matched', 'only_excel', 'only_system'] as const).map(f => (
                  <button key={f} onClick={() => setFilter(f)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${filter === f ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>
                    {f === 'all'         ? `Tất cả (${result.rows.length})` :
                     f === 'matched'     ? `Khớp (${result.matchedCount})` :
                     f === 'only_excel'  ? `Chỉ file (${result.onlyExcel})` :
                                          `Chỉ hệ thống (${result.onlySystem})`}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">{displayed.length} dòng</span>
                {(driverFilter || dateFrom || dateTo || materialFilter || pickupFilter || dropFilter) && (
                  <button onClick={clearFilters} className="text-xs text-red-500 hover:text-red-700 font-medium flex items-center gap-1">
                    <XMarkIcon className="w-3 h-3" /> Xóa lọc
                  </button>
                )}
              </div>
            </div>

            {/* Hàng 2: lọc ngày */}
            <div className="flex flex-wrap gap-3 items-center">
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-gray-500 whitespace-nowrap">Từ ngày</label>
                <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                  className="input text-sm h-8 w-36" />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-gray-500 whitespace-nowrap">Đến ngày</label>
                <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
                  className="input text-sm h-8 w-36" />
              </div>
              {(dateFrom || dateTo) && (
                <button onClick={() => { setDateFrom(''); setDateTo(''); }}
                  className="text-xs text-gray-400 hover:text-gray-600">
                  <XMarkIcon className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Hàng 3: lọc tài xế / vật liệu / nơi lấy / nơi đổ */}
            <div className="flex flex-wrap gap-3">
              <select value={driverFilter} onChange={e => setDriverFilter(e.target.value)}
                className="input text-sm h-8 w-44">
                <option value="">Tất cả tài xế</option>
                {uniqueDrivers.map(d => <option key={d} value={d}>{d}</option>)}
              </select>

              <select value={materialFilter} onChange={e => setMaterialFilter(e.target.value)}
                className="input text-sm h-8 w-44">
                <option value="">Tất cả vật liệu</option>
                {uniqueMaterials.map(m => <option key={m} value={m}>{m}</option>)}
              </select>

              <select value={pickupFilter} onChange={e => setPickupFilter(e.target.value)}
                className="input text-sm h-8 w-44">
                <option value="">Tất cả nơi lấy</option>
                {uniquePickups.map(p => <option key={p} value={p}>{p}</option>)}
              </select>

              <select value={dropFilter} onChange={e => setDropFilter(e.target.value)}
                className="input text-sm h-8 w-44">
                <option value="">Tất cả nơi đổ</option>
                {uniqueDrops.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="card overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    <th className="px-3 py-3 text-left w-28">Trạng thái</th>
                    <th className="px-3 py-3 text-left">Ngày</th>
                    <th className="px-3 py-3 text-left">Tài xế</th>
                    <th className="px-3 py-3 text-left">Vật liệu</th>
                    <th className="px-3 py-3 text-left">Nơi lấy</th>
                    <th className="px-3 py-3 text-left">Nơi đổ</th>
                    <th className="px-3 py-3 text-center">TC File</th>
                    <th className="px-3 py-3 text-center">TC Hệ thống</th>
                    <th className="px-3 py-3 text-left">Ghi chú file</th>
                  </tr>
                </thead>
                <tbody>
                  {displayed.length === 0 ? (
                    <tr><td colSpan={9} className="text-center py-12 text-gray-400">Không có dữ liệu</td></tr>
                  ) : displayed.map((row, i) => {
                    const { label, cls } = STATUS_BADGE[row.status];
                    const bgCls = STATUS_COLOR[row.status];
                    const dateLabel = row.excel?.dateLabel ?? (row.system?.trip_date ? fmtDate(row.system.trip_date) : '—');
                    const driver  = row.excel?.driver  ?? row.system?.driver_id?.full_name  ?? '—';
                    const mat     = row.excel?.material ?? row.system?.material_name ?? '—';
                    const pickup  = row.excel?.pickup  ?? row.system?.pickup_location ?? '—';
                    const drop    = row.excel?.drop    ?? row.system?.drop_location   ?? '—';
                    const exOT    = row.excel?.is_overtime;
                    const sysOT   = row.system?.is_overtime;
                    const otMismatch = row.status === 'matched' && exOT !== sysOT;

                    return (
                      <tr key={i} className={`border-b border-gray-100 hover:brightness-95 transition-all ${bgCls}`}>
                        <td className="px-3 py-2.5">
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${cls}`}>{label}</span>
                        </td>
                        <td className="px-3 py-2.5 text-gray-700 whitespace-nowrap">{dateLabel}</td>
                        <td className="px-3 py-2.5 font-medium text-gray-900">{driver}</td>
                        <td className="px-3 py-2.5 text-gray-700 max-w-[160px] truncate" title={mat}>{mat}</td>
                        <td className="px-3 py-2.5 text-gray-600 max-w-[160px] truncate" title={pickup}>{pickup}</td>
                        <td className="px-3 py-2.5 text-gray-600 max-w-[160px] truncate" title={drop}>{drop}</td>
                        <td className="px-3 py-2.5 text-center">
                          {row.excel ? (exOT ? <span className="text-orange-500 font-bold">✓</span> : <span className="text-gray-300">—</span>) : <span className="text-gray-200">—</span>}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {row.system ? (
                            <span className={sysOT ? (otMismatch ? 'text-red-500 font-bold' : 'text-orange-500 font-bold') : 'text-gray-300'}>
                              {sysOT ? '✓' : '—'}
                            </span>
                          ) : <span className="text-gray-200">—</span>}
                        </td>
                        <td className="px-3 py-2.5 text-gray-500 text-xs max-w-[200px] truncate" title={row.excel?.note}>{row.excel?.note || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ── sub-components ── */
function SummaryCard({ label, value, sub, color }: { label: string; value: any; sub: string; color: string }) {
  return (
    <div className="card py-4 px-5">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}

function StatCard({ icon, label, value, cls }: { icon: string; label: string; value: number; cls: string }) {
  return (
    <div className={`card border py-4 px-5 ${cls}`}>
      <p className="text-xs font-semibold mb-1 opacity-80">{icon} {label}</p>
      <p className="text-3xl font-bold">{value}</p>
      <p className="text-xs opacity-60 mt-0.5">chuyến</p>
    </div>
  );
}
