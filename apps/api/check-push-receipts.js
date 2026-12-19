const https = require('https');

// Kiểm tra receipt của các ticket vừa gửi
// Gửi test push trước rồi lấy ticket IDs để check
const tokens = [
  'ExponentPushToken[yX_509Gqhu2CVf6uvXpkqT]',
  'ExponentPushToken[FyimMcDdxQOBqkRBi1vCE2]',
  'ExponentPushToken[nXCAEIL10eu--ibzmWDNZE]',
];

const names = ['Nguyễn Đức Huy', 'Tài Khoản Demo', 'Phan Thị Thúy Trang'];

function request(path, body, cb) {
  const payload = JSON.stringify(body);
  const req = https.request({
    hostname: 'exp.host',
    path,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload),
      'Accept': 'application/json',
    }
  }, res => {
    let d = '';
    res.on('data', c => d += c);
    res.on('end', () => cb(JSON.parse(d)));
  });
  req.on('error', e => console.log('Error:', e.message));
  req.write(payload);
  req.end();
}

// Step 1: Gửi push
const messages = tokens.map((to, i) => ({
  to,
  title: '🔔 Test từ Nam Thành',
  body: `Admin ${names[i]} — nếu thấy cái này push đang hoạt động!`,
  sound: 'default',
  priority: 'high',
  channelId: 'requests',
  badge: 1,
  _displayInForeground: true,
}));

console.log('Bước 1: Gửi push...');
request('/--/api/v2/push/send', messages, (result) => {
  const tickets = result.data || [];
  tickets.forEach((t, i) => {
    console.log(`  ${names[i]}: ${t.status === 'ok' ? '✅ Ticket: ' + t.id : '❌ ' + t.message}`);
  });

  const ticketIds = tickets.filter(t => t.status === 'ok').map(t => t.id);
  if (ticketIds.length === 0) { console.log('Không có ticket nào thành công'); return; }

  // Step 2: Chờ 3 giây rồi check receipts
  console.log('\nBước 2: Chờ 3 giây rồi kiểm tra receipt từ Apple...');
  setTimeout(() => {
    request('/--/api/v2/push/getReceipts', { ids: ticketIds }, (receipts) => {
      const data = receipts.data || {};
      ticketIds.forEach((id, i) => {
        const r = data[id];
        const name = names[i];
        if (!r) {
          console.log(`  ${name}: ⏳ Chưa có receipt (Apple đang xử lý)`);
        } else if (r.status === 'ok') {
          console.log(`  ${name}: ✅ Apple đã nhận — push thành công`);
        } else {
          console.log(`  ${name}: ❌ Apple từ chối — ${r.message} | lỗi: ${r.details?.error}`);
          if (r.details?.error === 'DeviceNotRegistered') {
            console.log(`    → Token cũ/không hợp lệ, cần đăng nhập lại app`);
          }
          if (r.details?.error === 'InvalidCredentials') {
            console.log(`    → APNs credentials sai — cần rebuild app`);
          }
        }
      });
    });
  }, 3000);
});
