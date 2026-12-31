/**
 * Adsun GPS Cron Job
 * Sync dữ liệu km + nhiên liệu mỗi giờ
 */

const { getVehicleStatus, getFuelSummary, getRefuelLog } = require('../services/adsunSync');

async function syncAdsun() {
  try {
    const mongoose = require('mongoose');
    const AdsunLog = require('../models/AdsunLog');

    const now     = new Date();
    const dateStr = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }); // YYYY-MM-DD VN time

    console.info(`[Adsun] Bắt đầu sync ${dateStr}...`);

    // Lấy danh sách xe
    const vehicles = await getVehicleStatus();
    const serials  = vehicles.map(v => v.serial).filter(Boolean);
    if (!serials.length) { console.warn('[Adsun] Không có xe nào'); return; }

    // Lấy dữ liệu nhiên liệu + km
    const fuelData = await getFuelSummary(serials, now);

    let synced = 0;
    for (const item of fuelData) {
      await AdsunLog.findOneAndUpdate(
        { serial: item.serial, date: dateStr },
        { ...item, date: dateStr, synced_at: new Date() },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      synced++;
    }

    console.info(`[Adsun] ✅ Synced ${synced}/${vehicles.length} xe cho ${dateStr}`);
  } catch (err) {
    console.error('[Adsun] ❌ Sync error:', err.message);
  }
}

function startAdsunCron() {
  // Chạy ngay lập tức khi khởi động
  syncAdsun();

  // Sau đó chạy mỗi giờ
  setInterval(syncAdsun, 60 * 60 * 1000);

  console.info('[Adsun] Cron started — sync mỗi 60 phút');
}

module.exports = { startAdsunCron, syncAdsun };
