require('dotenv').config();
const mongoose = require('mongoose');

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const User = mongoose.model('User', new mongoose.Schema({}, { strict: false, collection: 'users' }));
  const Attendance = mongoose.model('Attendance', new mongoose.Schema({}, { strict: false, collection: 'attendances' }));
  const Request = mongoose.model('Request', new mongoose.Schema({}, { strict: false, collection: 'requests' }));
  
  const user = await User.findOne({ name: /TK Demo NV/i });
  
  console.log('═══════════════════════════════════════════');
  console.log('ATTENDANCE HIỆN TẠI');
  console.log('═══════════════════════════════════════════');
  console.log('');
  
  const att17 = await Attendance.findOne({ user_id: user._id, date: '2026-12-17' });
  const att18 = await Attendance.findOne({ user_id: user._id, date: '2026-12-18' });
  
  if (att17) {
    const cin = att17.check_in_time?.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false });
    const cout = att17.check_out_time?.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false });
    
    console.log('📅 Ngày 17/12:');
    console.log('  Giờ hiển thị:', cin, '-', cout);
    console.log('  ISO:', att17.check_in_time?.toISOString(), '→', att17.check_out_time?.toISOString());
  } else {
    console.log('❌ Ngày 17/12: không có');
  }
  
  console.log('');
  
  if (att18) {
    const cin = att18.check_in_time?.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false });
    const cout = att18.check_out_time?.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false });
    
    console.log('📅 Ngày 18/12:');
    console.log('  Giờ hiển thị:', cin, '-', cout);
  } else {
    console.log('❌ Ngày 18/12: không có');
  }
  
  console.log('');
  console.log('═══════════════════════════════════════════');
  console.log('REQUESTS ĐÃ DUYỆT');
  console.log('═══════════════════════════════════════════');
  console.log('');
  
  const reqs = await Request.find({
    created_by: user._id,
    type: 'attendance_adjustment',
    status: 'approved',
  }).sort('-approved_at').limit(5).lean();
  
  reqs.forEach((r, i) => {
    console.log((i+1) + '.', r.request_number);
    console.log('   Date:', r.payload?.date);
    console.log('   Giờ:', r.payload?.check_in_time, '-', r.payload?.check_out_time);
    console.log('   Approved:', r.approved_at);
    console.log('');
  });
  
  console.log('═══════════════════════════════════════════');
  console.log('GIẢI PHÁP');
  console.log('═══════════════════════════════════════════');
  console.log('');
  
  if (att17 && att17.check_in_time) {
    const cin = att17.check_in_time?.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false });
    if (cin === '00:00') {
      console.log('❌ Ngày 17 có giờ 00:00 - SAI!');
      console.log('   User yêu cầu: 08:00 - 17:00 cho ngày 18');
      console.log('   Nhưng lưu nhầm: 00:00 - 00:00 cho ngày 17');
      console.log('');
      console.log('✅ Cần:');
      console.log('   1. Xóa attendance ngày 17');
      console.log('   2. Update/tạo attendance ngày 18 với 08:00 - 17:00');
    }
  }
  
  await mongoose.disconnect();
})();
