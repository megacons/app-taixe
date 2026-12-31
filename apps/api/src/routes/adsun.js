const express = require('express');
const router  = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { getVehicleStatus, getFuelSummary, getRefuelLog } = require('../services/adsunSync');

/** GET /adsun/vehicles */
router.get('/vehicles', authenticate, authorize('coordinator', 'accountant', 'manager'), async (req, res) => {
  try {
    const vehicles = await getVehicleStatus();
    res.json({ success: true, data: vehicles });
  } catch (err) {
    console.error('[Adsun] /vehicles error:', err.message);
    res.status(500).json({ success: false, message: `Adsun error: ${err.message}` });
  }
});

/** GET /adsun/fuel?date=YYYY-MM-DD&dateTo=YYYY-MM-DD&beginTime=HH:MM&endTime=HH:MM */
router.get('/fuel', authenticate, authorize('coordinator', 'accountant', 'manager'), async (req, res) => {
  try {
    const date      = req.query.date   || new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
    const dateTo    = req.query.dateTo || date;
    const beginTime = req.query.beginTime || '00:00';
    let   endTime   = req.query.endTime   || '23:59';
    // Nếu endTime = beginTime, tự động set endTime = HH:59
    if (endTime === beginTime) {
      endTime = endTime.substring(0, 3) + '59';
    }
    const vehicles  = await getVehicleStatus();
    const serials   = vehicles.map(v => v.serial).filter(Boolean);
    if (!serials.length) return res.json({ success: true, data: [] });
    const fuel = await getFuelSummary(serials, date, dateTo, beginTime, endTime);
    res.json({ success: true, data: fuel });
  } catch (err) {
    console.error('[Adsun] /fuel error:', err.message);
    res.status(500).json({ success: false, message: `Adsun error: ${err.message}` });
  }
});

/** GET /adsun/refuel?date=YYYY-MM-DD */
router.get('/refuel', authenticate, authorize('coordinator', 'accountant', 'manager'), async (req, res) => {
  try {
    const date     = req.query.date ? new Date(req.query.date) : new Date();
    const vehicles = await getVehicleStatus();
    const serials  = vehicles.map(v => v.serial).filter(Boolean);
    if (!serials.length) return res.json({ success: true, data: [] });
    const logs = await getRefuelLog(serials, date);
    res.json({ success: true, data: logs });
  } catch (err) {
    console.error('[Adsun] /refuel error:', err.message);
    res.status(500).json({ success: false, message: `Adsun error: ${err.message}` });
  }
});

/** POST /adsun/sync */
router.post('/sync', authenticate, authorize('coordinator', 'manager'), async (req, res) => {
  try {
    const AdsunLog = require('../models/AdsunLog');
    const date     = req.body?.date ? new Date(req.body.date) : new Date();
    const dateStr  = date.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

    const vehicles = await getVehicleStatus();
    const serials  = vehicles.map(v => v.serial).filter(Boolean);
    if (!serials.length) return res.json({ success: true, message: 'Không có xe nào', data: [] });

    const fuelData = await getFuelSummary(serials, date);
    let saved = 0;
    for (const item of fuelData) {
      await AdsunLog.findOneAndUpdate(
        { serial: item.serial, date: dateStr },
        { ...item, date: dateStr, synced_at: new Date() },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      saved++;
    }
    res.json({ success: true, message: `Đã sync ${saved} xe cho ngày ${dateStr}`, data: fuelData });
  } catch (err) {
    console.error('[Adsun] /sync error:', err.message);
    res.status(500).json({ success: false, message: `Adsun error: ${err.message}` });
  }
});

module.exports = router;
