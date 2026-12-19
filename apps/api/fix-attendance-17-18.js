require('dotenv').config();
const mongoose = require('mongoose');

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const User = mongoose.model('User', new mongoose.Schema({}, { strict: false, collection: 'users' }));
  const Attendance = mongoose.model('Attendance', new mongoose.Schema({}, { strict: false, collection: 'attendances' }));
  
  const user = await User.findOne({ name: /TK Demo NV/i });
  
  console.log('═══════════════════════════════════════════');
  console.log('FIX ATTENDANCE');
  console.log('═══════════════════════════════════════════');
  console.log('');
  
  // 1. Xóa attendance ngày 17 (do request sai)
  console.log('1. Xóa attendance ngày 17/12...');
  await Attendance.deleteOne({ user_id: user._id, date: '2026-12-17' });
  console.log('   ✅ Đã xóa');
  console.log('');
  
  // 2. Update attendance ngày 18 → 08:00 - 17:00 đúng timezone VN
  console.log('2. Sửa attendance ngày 18/12 thành 08:00 - 17:00...');
  
  // Tạo Date objects theo VN LOCAL timezone
  const cin = new Date(2026, 11, 18, 8, 0, 0);   // 08:00 ngày 18/12/2026 VN
  const cout = new Date(2026, 11, 18, 17, 0, 0); // 17:00 ngày 18/12/2026 VN
  
  console.log('   check_in ISO:', cin.toISOString());
  console.log('   check_in VN:', cin.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }));
  console.log('   check_out ISO:', cout.toISOString());
  console.log('   check_out VN:', cout.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }));
  console.log('');
  
  let att18 = await Attendance.findOne({ user_id: user._id, date: '2026-12-18' });
  
  if (att18) {
    att18.check_in_time = cin;
    att18.check_out_time = cout;
    if (att18.sessions && att18.sessions.length > 0) {
      att18.sessions[0].check_in_time = cin;
      att18.sessions[att18.sessions.length - 1].check_out_time = cout;
    } else {
      att18.sessions = [{ check_in_time: cin, check_out_time: cout }];
    }
    att18.status = 'checked_out';
    await att18.save();
    console.log('   ✅ Đã update');
  } else {
    att18 = await Attendance.create({
      user_id: user._id,
      date: '2026-12-18',
      check_in_time: cin,
      check_out_time: cout,
      sessions: [{ check_in_time: cin, check_out_time: cout }],
      status: 'checked_out',
    });
    console.log('   ✅ Đã tạo mới');
  }
  
  console.log('');
  console.log('═══════════════════════════════════════════');
  console.log('KẾT QUẢ');
  console.log('═══════════════════════════════════════════');
  console.log('');
  console.log('✅ Ngày 17/12: đã xóa (do request sai ngày)');
  console.log('✅ Ngày 18/12: 08:00 - 17:00');
  console.log('');
  console.log('👉 Refresh trang chấm công web để xem kết quả:');
  console.log('   - Ngày 17: trống');
  console.log('   - Ngày 18: Có VP 08:00 - 17:00');
  
  await mongoose.disconnect();
})();
