require('dotenv').config();
const mongoose = require('mongoose');

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const User = mongoose.model('User', new mongoose.Schema({}, { strict: false, collection: 'users' }));
  const Attendance = mongoose.model('Attendance', new mongoose.Schema({}, { strict: false, collection: 'attendances' }));
  
  const user = await User.findOne({ name: /TK Demo NV/i });
  
  console.log('═══════════════════════════════════════════');
  console.log('FIX CUỐI CÙNG - NGÀY 18/12');
  console.log('═══════════════════════════════════════════');
  console.log('');
  
  // Tính toán Date đúng: 08:00 VN = 01:00 UTC, 17:00 VN = 10:00 UTC
  const toUTC = (dateStr, timeStr) => {
    const [h, m] = timeStr.split(':').map(Number);
    const [y, mo, d] = dateStr.split('-').map(Number);
    // VN = UTC+7 → trừ 7 giờ để lưu UTC
    return new Date(Date.UTC(y, mo - 1, d, h - 7, m, 0, 0));
  };
  
  const cinDate = toUTC('2026-12-18', '08:00');
  const coutDate = toUTC('2026-12-18', '17:00');
  
  console.log('Date objects (logic MỚI - Date.UTC):');
  console.log('  08:00 VN → ISO:', cinDate.toISOString());
  console.log('  08:00 VN → Display:', cinDate.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }));
  console.log('  17:00 VN → ISO:', coutDate.toISOString());
  console.log('  17:00 VN → Display:', coutDate.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }));
  console.log('');
  
  // Update attendance
  let att = await Attendance.findOne({ user_id: user._id, date: '2026-12-18' });
  
  if (!att) {
    att = await Attendance.create({
      user_id: user._id,
      date: '2026-12-18',
      check_in_time: cinDate,
      check_out_time: coutDate,
      sessions: [{ check_in_time: cinDate, check_out_time: coutDate }],
      status: 'checked_out',
    });
    console.log('✅ Tạo attendance mới');
  } else {
    att.check_in_time = cinDate;
    att.check_out_time = coutDate;
    if (att.sessions && att.sessions.length > 0) {
      att.sessions[0].check_in_time = cinDate;
      att.sessions[att.sessions.length - 1].check_out_time = coutDate;
    } else {
      att.sessions = [{ check_in_time: cinDate, check_out_time: coutDate }];
    }
    att.status = 'checked_out';
    await att.save();
    console.log('✅ Update attendance existing');
  }
  
  console.log('');
  console.log('═══════════════════════════════════════════');
  console.log('VERIFY');
  console.log('═══════════════════════════════════════════');
  console.log('');
  
  const verify = await Attendance.findOne({ user_id: user._id, date: '2026-12-18' });
  const cinDisplay = verify.check_in_time.toLocaleString('vi-VN', { 
    timeZone: 'Asia/Ho_Chi_Minh', 
    hour: '2-digit', 
    minute: '2-digit', 
    hour12: false 
  });
  const coutDisplay = verify.check_out_time.toLocaleString('vi-VN', { 
    timeZone: 'Asia/Ho_Chi_Minh', 
    hour: '2-digit', 
    minute: '2-digit', 
    hour12: false 
  });
  
  console.log('Attendance ngày 18/12:');
  console.log('  Hiển thị:', cinDisplay, '-', coutDisplay);
  console.log('');
  
  if (cinDisplay === '08:00' && coutDisplay === '17:00') {
    console.log('✅ ✅ ✅ SUCCESS!');
    console.log('Giờ hiển thị ĐÚNG: 08:00 - 17:00');
  } else {
    console.log('❌ VẪN SAI:', cinDisplay, '-', coutDisplay);
  }
  
  console.log('');
  console.log('👉 Refresh trang chấm công để xem kết quả');
  
  await mongoose.disconnect();
})();
