require('dotenv').config();
const mongoose = require('mongoose');

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const User = mongoose.model('User', new mongoose.Schema({}, { strict: false, collection: 'users' }));
  const Request = mongoose.model('Request', new mongoose.Schema({}, { strict: false, collection: 'requests' }));
  
  const user = await User.findOne({ name: /TK Demo NV/i });
  const lastReq = await Request.findOne().sort('-request_number').lean();
  const nextNum = (lastReq?.request_number || 0) + 1;
  
  // Format date ĐÚNG theo VN timezone
  const testDate = new Date(2026, 11, 18); // 18/12/2026
  const dateStr = `${testDate.getFullYear()}-${String(testDate.getMonth() + 1).padStart(2, '0')}-${String(testDate.getDate()).padStart(2, '0')}`;
  
  const request = await Request.create({
    type: 'attendance_adjustment',
    title: 'TEST - Ngày 18/12 với code mới',
    created_by: user._id,
    request_number: nextNum,
    payload: {
      date: dateStr,
      check_in_time: '08:00',
      check_out_time: '17:00',
      reason: 'Test request với format date đúng - không dùng toISOString',
    },
    status: 'pending',
    timeline: [{ action: 'created', by: user._id, at: new Date() }],
  });
  
  console.log('✅ Tạo request TEST thành công');
  console.log('');
  console.log('Mã YC:', nextNum);
  console.log('Payload date:', dateStr);
  console.log('Hiển thị:', dateStr.split('-').reverse().join('/'));
  console.log('');
  console.log('👉 Làm theo:');
  console.log('1. Mở web admin');
  console.log('2. Refresh (Ctrl+F5) để clear cache');
  console.log('3. Tìm request mã:', nextNum);
  console.log('4. Click xem chi tiết');
  console.log('5. Kiểm tra: "📅 Ngày cần đổi: 18/12/2026" ✅');
  
  await mongoose.disconnect();
})();
