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
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');   // bỏ dấu để so sánh mềm

const makeKey = (date: string, driver: string, material: string, pickup: string, drop: string) =>
  [date, normalize(driver), normalize(material), normalize(pickup), normalize(drop)].join('||');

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

  /* ── parse Excel — tự detect format ── */
  const parseExcel = async (file: File): Promise<ExcelRow[]> => {
    const buf = await file.arrayBuffer();
    const wb  = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    const rows: ExcelRow[] = [];

    // Duyệt qua tất cả sheets
    for (const ws of wb.worksheets) {
      // Detect format bằng cách scan header row
      let headerRow = -1;
      let format: 'trip_list' | 'cat_tracking' | null = null;

      ws.eachRow((row, ri) => {
        if (headerRow !== -1) return;
        const cells = (row.values as any[]).map(c => String(c ?? '').toLowerCase());
        // Format 1: có cột STT ở đầu (file chuyến xe)
        if (cells.some(c => c === 'stt') && cells.some(c => c.includes('ngày') || c.includes('ngay'))) {
          headerRow = ri;
          format = 'trip_list';
        }
        // Format 2: bảng theo dõi cát — có BSX và Số chuyến
        if (cells.some(c => c.includes('bsx') || c === 'bsx') && cells.some(c => c.includes('chuyến') || c.includes('chuyen'))) {
          headerRow = ri;
          format = 'cat_tracking';
        }
      });

      if (format === null) continue;

      if (format === 'trip_list') {
        // Format cũ: 1=STT 2=Ngàygiờ 3=Tài xế 4=Xe 5=Vật liệu 6=KL 7=Nơilấy 8=Nơiđổ 9=Ghichú 10=Trạngthái 11=Tăngca
        ws.eachRow((row, ri) => {
          if (ri <= headerRow) return;
          const cells = row.values as any[];
          const sttRaw = cells[1];
          if (!sttRaw || isNaN(Number(sttRaw))) return;

          const rawDate = cells[2];
          let dateStr = '', dateLabel = '';
          if (rawDate instanceof Date) {
            dateLabel = rawDate.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
            dateStr = `${rawDate.getFullYear()}-${String(rawDate.getMonth()+1).padStart(2,'0')}-${String(rawDate.getDate()).padStart(2,'0')}`;
          } else if (typeof rawDate === 'string') {
            const m = rawDate.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
            if (m) { dateStr = `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`; dateLabel = `${m[1].padStart(2,'0')}/${m[2].padStart(2,'0')}/${m[3]}`; }
          }
          if (!dateStr) return;

          const driver   = String(cells[3]  ?? '').trim();
          const vehicle  = String(cells[4]  ?? '').trim();
          const material = String(cells[5]  ?? '').trim();
          const quantity = String(cells[6]  ?? '').trim();
          const pickup   = String(cells[7]  ?? '').trim();
          const drop     = String(cells[8]  ?? '').trim();
          const note     = String(cells[9]  ?? '').trim();
          const status   = String(cells[10] ?? '').trim();
          const otRaw    = String(cells[11] ?? '').trim();
          const is_overtime = ['có', 'co', '1', 'true'].includes(otRaw.toLowerCase());

          rows.push({ stt: Number(sttRaw), date: dateStr, dateLabel, driver, vehicle,
            material, quantity, pickup, drop, note, status, is_overtime,
            key: makeKey(dateStr, driver, material, pickup, drop) });
        });

      } else if (format === 'cat_tracking') {
        // Format mới: Ngày, BSX, Tên tài xế, Nơi lấy, Tên Hàng, Số chuyến, Số m3, Tổng m3, ĐG, Tiền, Giao CT...
        // Tìm vị trí cột từ header
        let colNgay = -1, colBsx = -1, colTaixe = -1, colNoiLay = -1, colHang = -1,
            colSoChuyen = -1, colGiaoCT = -1;

        const hRow = ws.getRow(headerRow);
        const hCells = hRow.values as any[];
        hCells.forEach((c, i) => {
          const v = String(c ?? '').toLowerCase().trim();
          if (v === 'ngày' || v === 'ngay') colNgay = i;
          else if (v === 'bsx') colBsx = i;
          else if (v.includes('tài xế') || v.includes('tai xe') || v.includes('tên tài') || v.includes('ten tai')) colTaixe = i;
          else if (v.includes('nơi lấy') || v.includes('noi lay')) colNoiLay = i;
          else if (v.includes('tên hàng') || v.includes('ten hang') || v.includes('tên h')) colHang = i;
          else if (v.includes('số chuyến') || v.includes('so chuyen') || v === 'số chuyến') colSoChuyen = i;
          else if (v.includes('giao công') || v.includes('giao cong') || v.includes('ct') || v.includes('công trình')) colGiaoCT = i;
        });

        // Fallback: đoán theo thứ tự nếu không tìm được
        if (colNgay === -1) colNgay = 1;
        if (colBsx === -1) colBsx = 2;
        if (colTaixe === -1) colTaixe = 3;
        if (colNoiLay === -1) colNoiLay = 4;
        if (colHang === -1) colHang = 5;
        if (colSoChuyen === -1) colSoChuyen = 6;
        if (colGiaoCT === -1) colGiaoCT = 11;

        let sttCounter = 0;
        ws.eachRow((row, ri) => {
          if (ri <= headerRow) return;
          const cells = row.values as any[];

          // Parse ngày
          const rawDate = cells[colNgay];
          if (!rawDate) return;
          let dateStr = '', dateLabel = '';

          if (rawDate instanceof Date) {
            dateLabel = rawDate.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
            dateStr = `${rawDate.getFullYear()}-${String(rawDate.getMonth()+1).padStart(2,'0')}-${String(rawDate.getDate()).padStart(2,'0')}`;
          } else if (typeof rawDate === 'string') {
            // "5/18/26" hoặc "18/5/26" hoặc "5/18/2026"
            let m = rawDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
            if (m) {
              let [, a, b, y] = m;
              if (y.length === 2) y = '20' + y;
              // Phân biệt M/D/Y vs D/M/Y: nếu a > 12 thì là ngày
              let month: string, day: string;
              if (parseInt(a) > 12) { day = a; month = b; }
              else if (parseInt(b) > 12) { month = a; day = b; }
              else { month = a; day = b; } // mặc định M/D
              dateStr = `${y}-${month.padStart(2,'0')}-${day.padStart(2,'0')}`;
              dateLabel = `${day.padStart(2,'0')}/${month.padStart(2,'0')}/${y}`;
            }
          }
          if (!dateStr) return;

          const driver   = String(cells[colTaixe]    ?? '').trim();
          const vehicle  = String(cells[colBsx]      ?? '').trim();
          const pickup   = String(cells[colNoiLay]   ?? '').trim();
          const material = String(cells[colHang]     ?? '').trim();
          const drop     = String(cells[colGiaoCT]   ?? '').trim();
          const soChuyenRaw = cells[colSoChuyen];
          const soChuyen = Number(soChuyenRaw) || 1;

          if (!driver && !material) return;
          if (soChuyenRaw === '' || soChuyenRaw === null || soChuyenRaw === undefined) return;
          if (isNaN(Number(soChuyenRaw))) return;

          // Mỗi dòng = nhiều chuyến → tạo nhiều ExcelRow
          for (let i = 0; i < soChuyen; i++) {
            sttCounter++;
            rows.push({
              stt: sttCounter,
              date: dateStr, dateLabel,
              driver, vehicle, material, pickup, drop,
              quantity: String(cells[colSoChuyen + 1] ?? ''),
              note: '', status: 'Hoàn thành', is_overtime: false,
              key: makeKey(dateStr, driver, material, pickup, drop),
            });
          }
        });
      }
    }

    return rows;
  };

    return rows;
  };

  /* ── fetch system trips for month/year ── */
  const fetchSystemTrips = async (month: number, year: number): Promise<SystemTrip[]> => {
    const res = await api.get('/trips', { params: { month, year, limit: 2000, sort: 'trip_date' } });
    const raw: any[] = res.data?.trips ?? [];
    return raw.map(t => {
      const d  = new Date(t.trip_date);
      const vn = new Date(d.getTime() + 7*3600*1000);
      const dateStr = `${vn.getUTCFullYear()}-${String(vn.getUTCMonth()+1).padStart(2,'0')}-${String(vn.getUTCDate()).padStart(2,'0')}`;
      const driverName = t.driver_id?.full_name ?? '';
      const key = makeKey(dateStr, driverName, t.material_name ?? '', t.pickup_location ?? '', t.drop_location ?? '');
      return { ...t, key } as SystemTrip;
    });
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

      // Lấy tháng/năm từ dòng đầu
      const firstDate = excelRows.find(r => r.date)?.date ?? '';
      const [yyyy, mm] = firstDate.split('-').map(Number);
      if (!yyyy || !mm) { toast.error(`Debug: rows=${excelRows.length}, firstDate="${firstDate}", sample=${JSON.stringify(excelRows[0])}`); setLoading(false); return; }

      const sysTrips = await fetchSystemTrips(mm, yyyy);
      const rows     = reconcile(excelRows, sysTrips);

      const matched   = rows.filter(r => r.status === 'matched').length;
      const onlyExcel = rows.filter(r => r.status === 'only_excel').length;
      const onlySys   = rows.filter(r => r.status === 'only_system').length;

      setResult({
        month: mm, year: yyyy, rows,
        excelTotal: excelRows.length,
        sysTotal:   sysTrips.length,
        matchedCount: matched,
        onlyExcel,
        onlySystem: onlySys,
        excelOT: excelRows.filter(r => r.is_overtime).length,
        sysOT:   sysTrips.filter(t => t.is_overtime).length,
      });
      toast.success('Đối chiếu hoàn tất');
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
    if (driverFilter) {
      const name = r.excel?.driver ?? r.system?.driver_id?.full_name ?? '';
      if (!name.toLowerCase().includes(driverFilter.toLowerCase())) return false;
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
          <div className="flex flex-wrap gap-3 items-center">
            <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
              {(['all', 'matched', 'only_excel', 'only_system'] as const).map(f => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${filter === f ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>
                  {f === 'all' ? `Tất cả (${result.rows.length})` :
                   f === 'matched' ? `Khớp (${result.matchedCount})` :
                   f === 'only_excel' ? `Chỉ file (${result.onlyExcel})` :
                   `Chỉ hệ thống (${result.onlySystem})`}
                </button>
              ))}
            </div>
            <input
              type="text" placeholder="Lọc tên tài xế..."
              value={driverFilter} onChange={e => setDriverFilter(e.target.value)}
              className="input text-sm w-48"
            />
            {driverFilter && (
              <button onClick={() => setDriverFilter('')} className="text-gray-400 hover:text-gray-600">
                <XMarkIcon className="w-4 h-4" />
              </button>
            )}
            <span className="text-xs text-gray-400 ml-auto">{displayed.length} dòng</span>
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
