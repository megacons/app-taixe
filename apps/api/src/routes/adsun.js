/**
 * GET /adsun/vehicles          — Danh sách xe + mức xăng realtime
 * GET /adsun/fuel?date=YYYY-MM-DD  — Tổng hợp nhiên liệu + km theo ngày
 * GET /adsun/refuel?date=YYYY-MM-DD — Log đổ xăng theo ngày
 * POST /adsun/sync             — Sync dữ liệu ngày hôm nay vào DB
 */

const express = require('express');
const router  = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { getVehicleStatus, getFuelSummary, getRefuelLog } = require('../services/adsunSync');

/** GET /adsun/vehicles — Xe + xăng realtime */
router.get('/vehicles', authenticate, authorize('coordinator', 'accountant', 'manager'), async (req, res, next) => {
  try {
    console.info('[Adsun] GET /vehicles called');
    const vehicles = await getVehicleStatus();
    res.json({ success: true, data: vehicles });
  } catch (err) { 
    console.error('[Adsun] vehicles error:', err.message);
    next(err); 
  }
});

/** GET /adsun/fuel?date=YYYY-MM-DD */
router.get('/fuel', authenticate, authorize('coordinator', 'accountant', 'manager'), async (req, res, next) => {
  try {
    const date     = req.query.date ? new Date(req.query.date) : new Date();
    const vehicles = await getVehicleStatus();
    const serials  = vehicles.map(v => v.serial).filter(Boolean);
    if (!serials.length) return res.json({ success: true, data: [] });

    const fuel = await getFuelSummary(serials, date);
    res.json({ success: true, data: fuel });
  } catch (err) { next(err); }
});

/** GET /adsun/refuel?date=YYYY-MM-DD */
router.get('/refuel', authenticate, authorize('coordinator', 'accountant', 'manager'), async (req, res, next) => {
  try {
    const date     = req.query.date ? new Date(req.query.date) : new Date();
    const vehicles = await getVehicleStatus();
    const serials  = vehicles.map(v => v.serial).filter(Boolean);
    if (!serials.length) return res.json({ success: true, data: [] });

    const logs = await getRefuelLog(serials, date);
    res.json({ success: true, data: logs });
  } catch (err) { next(err); }
});

/** POST /adsun/sync — Sync hôm nay vào DB (gọi từ cron) */
router.post('/sync', authenticate, authorize('coordinator', 'manager'), async (req, res, next) => {
  try {
    const mongoose  = require('mongoose');
    const AdsunLog  = require('../models/AdsunLog');
    const date      = req.body.date ? new Date(req.body.date) : new Date();
    const dateStr   = date.toISOString().slice(0, 10);

    const vehicles = await getVehicleStatus();
    const serials  = vehicles.map(v => v.serial).filter(Boolean);
    if (!serials.length) return res.json({ success: true, message: 'Không có xe nào' });

    const [fuelData, refuelData] = await Promise.all([
      getFuelSummary(serials, date),
      getRefuelLog(serials, date),
    ]);

    // Upsert vào DB
    let saved = 0;
    for (const item of fuelData) {
      await AdsunLog.findOneAndUpdate(
        { serial: item.serial, date: dateStr },
        { ...item, date: dateStr, synced_at: new Date() },
        { upsert: true, new: true }
      );
      saved++;
    }

    console.info(`[Adsun] Synced ${saved} vehicles for ${dateStr}`);
    res.json({ success: true, message: `Đã sync ${saved} xe cho ngày ${dateStr}`, data: fuelData });
  } catch (err) { next(err); }
});

module.exports = router;
