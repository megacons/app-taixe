/**
 * Adsun GPS Sync Service
 * Tự động đăng nhập Adsun và đồng bộ dữ liệu km + nhiên liệu vào DB
 */

const axios = require('axios');

const ADSUN_CONFIG = {
  username:   'ctynamthanh',
  password:   '300314',
  companyId:  '7054',
  loginUrl:   'https://identity.adsun.vn/api/Auth/Login',
  deviceUrl:  'https://systemroute.adgps.vn/api/Device/GetDeviceStatusByCompanyId',
  fuelUrl:    'https://systemroute.adgps.vn/api/LogManager/TongHopNlBySerialListV2',
  refuelUrl:  'https://systemroute.adgps.vn/api/LogManager/RefuelLogBySerial',
};

let cachedToken = null;
let tokenExpiry  = 0;

/** Đăng nhập lấy token (tự cache, tự làm mới khi hết hạn) */
async function getToken() {
  if (cachedToken && Date.now() < tokenExpiry - 60000) return cachedToken;

  const res = await axios.post(
    ADSUN_CONFIG.loginUrl,
    { Username: ADSUN_CONFIG.username, Pwd: ADSUN_CONFIG.password, Os: 'Web' },
    { headers: { 'Content-Type': 'application/json', 'x-client-site': 'adsun.vn' }, timeout: 10000 }
  );

  const token = res.data?.token;
  if (!token) throw new Error('Adsun login failed: no token');

  // JWT exp thường 30 phút
  cachedToken = token;
  tokenExpiry  = Date.now() + 25 * 60 * 1000; // cache 25 phút
  return token;
}

function adsunHeaders(token) {
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type':  'application/json',
    'x-client-site': 'adsun.vn',
    'origin':        'https://dinhvi.adsun.vn',
  };
}

/** Lấy danh sách tất cả xe (serial, biển số, mức xăng hiện tại, tốc độ) */
async function getVehicleStatus() {
  const token = await getToken();
  const res   = await axios.get(
    `${ADSUN_CONFIG.deviceUrl}?companyId=${ADSUN_CONFIG.companyId}`,
    { headers: adsunHeaders(token), timeout: 15000 }
  );

  const content = typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
  // Parse bằng regex vì JSON có duplicate key
  const bs      = [...content.matchAll(/"Bs"\s*:\s*"([^"]+)"/g)].map(m => m[1]);
  const serials  = [...content.matchAll(/"Serial"\s*:\s*"([^"]+)"/g)].map(m => m[1]);
  const fuels    = [...content.matchAll(/"mucXang"\s*:\s*([\d.]+)/g)].map(m => parseFloat(m[1]));
  const speeds   = [...content.matchAll(/"speed"\s*:\s*([\d.]+)/g)].map(m => parseFloat(m[1]));

  return bs.map((plate, i) => ({
    plate,
    serial:       serials[i] ?? '',
    fuel_current: fuels[i]   ?? 0,
    speed:        speeds[i]  ?? 0,
  }));
}

/** Lấy tổng hợp nhiên liệu + km theo ngày cho danh sách serial */
async function getFuelSummary(serials, date) {
  const token = await getToken();
  // Format: MM/DD/YYYY
  const d   = date instanceof Date ? date : new Date(date);
  const mm  = String(d.getMonth() + 1).padStart(2, '0');
  const dd  = String(d.getDate()).padStart(2, '0');
  const yyyy = d.getFullYear();
  const dateStr = `${mm}/${dd}/${yyyy}`;

  const res = await axios.post(
    `${ADSUN_CONFIG.fuelUrl}?companyId=${ADSUN_CONFIG.companyId}&beginTime=00:00:00%20${dateStr}&endTime=23:59:59%20${dateStr}`,
    serials,
    { headers: adsunHeaders(token), timeout: 15000 }
  );

  return (res.data?.TongHopNlTranfers ?? []).map(item => ({
    serial:          item.Serial,
    plate:           item.Bs,
    date:            item.DateTime?.slice(0, 10),
    km_gps:          item.KmGps ?? 0,
    km_co:           item.KmCo  ?? 0,
    fuel_start:      item.NhienLieuDauNgay ?? 0,
    fuel_consumed:   item.NhienLieuTieuThu ?? 0,
    fuel_added:      parseFloat((item.FuelValue ?? '0').replace(';', '')) || 0,
    work_minutes:    item.ThoiGianLamViec ?? 0,
    driver_names:    item.DriverNames ?? '',
    tank_capacity:   item.DungTichBinh ?? 0,
  }));
}

/** Lấy log đổ nhiên liệu trong ngày */
async function getRefuelLog(serials, date) {
  const token = await getToken();
  const d    = date instanceof Date ? date : new Date(date);
  const mm   = String(d.getMonth() + 1).padStart(2, '0');
  const dd   = String(d.getDate()).padStart(2, '0');
  const yyyy = d.getFullYear();
  const dateStr = `${mm}/${dd}/${yyyy}`;

  const res = await axios.post(
    `${ADSUN_CONFIG.refuelUrl}?companyId=${ADSUN_CONFIG.companyId}&beginTime=00:00:00%20${dateStr}&endTime=23:59:59%20${dateStr}`,
    serials,
    { headers: adsunHeaders(token), timeout: 15000 }
  );

  return (res.data?.RefueLogList ?? []).map(item => ({
    serial:       item.Serial,
    plate:        item.Bs,
    fuel_added:   item.FuelValue ?? 0,
    fuel_before:  item.FuelBatDau ?? 0,
    fuel_after:   item.FuelKetThuc ?? 0,
    time:         item.DateUpdate,
    location:     item.Location?.Address ?? '',
    lat:          item.Location?.Lat ?? 0,
    lng:          item.Location?.Lng ?? 0,
    driver:       item.DriverName ?? '',
  }));
}

module.exports = { getToken, getVehicleStatus, getFuelSummary, getRefuelLog };
