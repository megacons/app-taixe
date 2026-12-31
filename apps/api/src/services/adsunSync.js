/**
 * Adsun GPS Sync Service
 * Tự động đăng nhập Adsun và đồng bộ dữ liệu km + nhiên liệu vào DB
 * Dùng https built-in, không cần axios
 */

const https = require('https');

const ADSUN_CONFIG = {
  username:  'ctynamthanh',
  password:  '300314',
  companyId: '7054',
};

let cachedToken = null;
let tokenExpiry  = 0;

/** HTTP POST helper dùng https built-in */
function httpPost(hostname, path, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const data = typeof body === 'string' ? body : JSON.stringify(body);
    const req  = https.request({
      hostname, path, method: 'POST',
      timeout: 15000,
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data), ...headers },
    }, res => {
      let raw = '';
      res.on('data', c => raw += c);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, data: JSON.parse(raw) }); }
        catch { resolve({ status: res.statusCode, data: raw }); }
      });
    });
    req.on('timeout', () => { req.destroy(); reject(new Error(`Timeout POST ${hostname}${path}`)); });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

/** HTTP GET helper */
function httpGet(hostname, path, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request({ hostname, path, method: 'GET', timeout: 15000, headers }, res => {
      let raw = '';
      res.on('data', c => raw += c);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, data: JSON.parse(raw) }); }
        catch { resolve({ status: res.statusCode, data: raw }); }
      });
    });
    req.on('timeout', () => { req.destroy(); reject(new Error(`Timeout GET ${hostname}${path}`)); });
    req.on('error', reject);
    req.end();
  });
}

/** Đăng nhập lấy token (tự cache 25 phút) */
async function getToken() {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;

  // Login lấy AccessToken từ identity.adgps.vn/Auth/LoginV5
  const r = await httpPost(
    'identity.adgps.vn',
    '/Auth/LoginV5',
    { Username: ADSUN_CONFIG.username, Pwd: ADSUN_CONFIG.password, Os: 'Web' },
    { 'x-client-site': 'adsun.vn', 'origin': 'https://dinhvi.adsun.vn' }
  );

  const token = r.data?.AccessToken;
  if (!token) throw new Error(`Adsun login failed: ${JSON.stringify(r.data).substring(0, 100)}`);
  cachedToken = token;
  tokenExpiry  = Date.now() + 25 * 60 * 1000;
  return cachedToken;
}

function adsunHeaders(token) {
  return {
    'Authorization': `Bearer ${token}`,
    'x-client-site': 'adsun.vn',
    'origin':        'https://dinhvi.adsun.vn',
  };
}

/** Lấy danh sách xe + mức xăng realtime */
async function getVehicleStatus() {
  const token = await getToken();
  const r     = await httpGet(
    'systemroute.adgps.vn',
    `/api/Device/GetDeviceStatusByCompanyId?companyId=${ADSUN_CONFIG.companyId}`,
    adsunHeaders(token)
  );
  const content = typeof r.data === 'string' ? r.data : JSON.stringify(r.data);
  const bs      = [...content.matchAll(/"Bs"\s*:\s*"([^"]+)"/g)].map(m => m[1]);
  const serials  = [...content.matchAll(/"Serial"\s*:\s*"([^"]+)"/g)].map(m => m[1]);
  const fuels    = [...content.matchAll(/"mucXang"\s*:\s*([\d.]+)/g)].map(m => parseFloat(m[1]));
  const speeds   = [...content.matchAll(/"speed"\s*:\s*([\d.]+)/g)].map(m => parseFloat(m[1]));
  return bs.map((plate, i) => ({ plate, serial: serials[i] ?? '', fuel_current: fuels[i] ?? 0, speed: speeds[i] ?? 0 }));
}

/** Lấy tổng hợp nhiên liệu + km theo ngày */
async function getFuelSummary(serials, date, beginTime = '00:00', endTime = '23:59') {
  const token = await getToken();
  const d     = date instanceof Date ? date : new Date(date);
  const mm    = String(d.getMonth() + 1).padStart(2, '0');
  const dd    = String(d.getDate()).padStart(2, '0');
  const yyyy  = d.getFullYear();
  const ds    = `${mm}/${dd}/${yyyy}`;
  const bt    = beginTime.length === 5 ? `${beginTime}:00` : beginTime;
  const et    = endTime.length   === 5 ? `${endTime}:59`   : endTime;
  const path  = `/api/LogManager/TongHopNlBySerialListV2?companyId=${ADSUN_CONFIG.companyId}&beginTime=${encodeURIComponent(bt + ' ' + ds)}&endTime=${encodeURIComponent(et + ' ' + ds)}`;
  const r     = await httpPost('systemroute.adgps.vn', path, serials, adsunHeaders(token));
  const raw = (r.data?.TongHopNlTranfers ?? []).map(item => ({
    serial:        item.Serial,
    plate:         item.Bs,
    date:          item.DateTime?.slice(0, 10),
    km_gps:        item.KmGps ?? 0,
    km_co:         item.KmCo ?? 0,
    fuel_start:    item.NhienLieuDauNgay ?? 0,
    fuel_consumed: item.NhienLieuTieuThu ?? 0,
    fuel_added:    parseFloat((item.FuelValue ?? '0').replace(/;.*/, '')) || 0,
    work_minutes:  item.ThoiGianLamViec ?? 0,
    driver_names:  item.DriverNames ?? '',
    tank_capacity: item.DungTichBinh ?? 0,
  }));

  // Deduplicate: gộp các dòng cùng serial (xe có 2 cảm biến → Adsun trả 2 dòng)
  const merged = {};
  raw.forEach(item => {
    const key = `${item.serial}_${item.date}`;
    if (!merged[key]) {
      merged[key] = { ...item };
    } else {
      // Cộng dồn km và nhiên liệu
      merged[key].km_gps        += item.km_gps;
      merged[key].fuel_consumed += item.fuel_consumed;
      merged[key].fuel_added    += item.fuel_added;
      merged[key].work_minutes   = Math.max(merged[key].work_minutes, item.work_minutes);
      // Giữ driver_names nếu có
      if (item.driver_names && !merged[key].driver_names) merged[key].driver_names = item.driver_names;
    }
  });
  return Object.values(merged);
}

/** Lấy log đổ nhiên liệu */
async function getRefuelLog(serials, date) {
  const token = await getToken();
  const d     = date instanceof Date ? date : new Date(date);
  const mm    = String(d.getMonth() + 1).padStart(2, '0');
  const dd    = String(d.getDate()).padStart(2, '0');
  const yyyy  = d.getFullYear();
  const ds    = `${mm}/${dd}/${yyyy}`;
  const path  = `/api/LogManager/RefuelLogBySerial?companyId=${ADSUN_CONFIG.companyId}&beginTime=00:00:00%20${ds}&endTime=23:59:59%20${ds}`;
  const r     = await httpPost('systemroute.adgps.vn', path, serials, adsunHeaders(token));
  return (r.data?.RefueLogList ?? []).map(item => ({
    serial:      item.Serial,
    plate:       item.Bs,
    fuel_added:  item.FuelValue ?? 0,
    fuel_before: item.FuelBatDau ?? 0,
    fuel_after:  item.FuelKetThuc ?? 0,
    time:        item.DateUpdate,
    location:    item.Location?.Address ?? '',
    lat:         item.Location?.Lat ?? 0,
    lng:         item.Location?.Lng ?? 0,
    driver:      item.DriverName ?? '',
  }));
}

module.exports = { getToken, getVehicleStatus, getFuelSummary, getRefuelLog };
