require('dotenv').config();
const mongoose = require('mongoose');
mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const { User } = require('./src/models');
  const admins = await User.find({ role: { $in: ['manager','coordinator','accountant'] } })
    .select('name role fcm_token updated_at').lean();
  admins.forEach(a => {
    const token = a.fcm_token;
    const isExpo = token && token.startsWith('ExponentPushToken');
    const updated = a.updated_at ? new Date(a.updated_at).toLocaleString('vi-VN') : 'unknown';
    console.log(`${a.name} | ${a.role}`);
    console.log(`  Token: ${token ? token.slice(0,50)+'...' : 'NO TOKEN'}`);
    console.log(`  Updated: ${updated}`);
    console.log('');
  });
  mongoose.disconnect();
});
