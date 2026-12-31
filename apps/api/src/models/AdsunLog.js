const mongoose = require('mongoose');

const adsunLogSchema = new mongoose.Schema({
  serial:        { type: String, required: true },
  plate:         { type: String },
  date:          { type: String, required: true }, // YYYY-MM-DD
  km_gps:        { type: Number, default: 0 },
  km_co:         { type: Number, default: 0 },
  fuel_start:    { type: Number, default: 0 },
  fuel_consumed: { type: Number, default: 0 },
  fuel_added:    { type: Number, default: 0 },
  work_minutes:  { type: Number, default: 0 },
  driver_names:  { type: String, default: '' },
  tank_capacity: { type: Number, default: 0 },
  synced_at:     { type: Date, default: Date.now },
}, { timestamps: true });

adsunLogSchema.index({ serial: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('AdsunLog', adsunLogSchema);
