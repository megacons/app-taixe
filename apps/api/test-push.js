const https = require('https');

// Test gửi push đến tất cả admin
const tokens = [
  'ExponentPushToken[yX_509Gqhu2CVf6uvXpkqT]',   // Nguyễn Đức Huy
  'ExponentPushToken[FyimMcDdxQOBqkRBi1vCE2]',   // Tài Khoản Demo
  'ExponentPushToken[nXCAEIL10eu--ibzmWDNZE]',   // Phan Thị Thúy Trang
];

const messages = tokens.map(to => ({
  to,
  title: '🔔 Test Push Notification',
  body: 'Nếu bạn thấy thông báo này → push đang hoạt động!',
  sound: 'default',
  priority: 'high',
  channelId: 'requests',
  badge: 1,
}));

const payload = JSON.stringify(messages);

const req = https.request({
  hostname: 'exp.host',
  path: '/--/api/v2/push/send',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
    'Accept': 'application/json',
  }
}, res => {
  let d = '';
  res.on('data', c => d += c);
  res.on('end', () => {
    const result = JSON.parse(d);
    result.data?.forEach((ticket, i) => {
      const name = ['Huy','Demo','Trang'][i];
      if (ticket.status === 'ok') {
        console.log(`✅ ${name}: Ticket ${ticket.id} — push gửi thành công`);
      } else {
        console.log(`❌ ${name}: ERROR — ${ticket.message} (${ticket.details?.error})`);
      }
    });
  });
});

req.on('error', e => console.log('Error:', e.message));
req.write(payload);
req.end();
