const forge = require('node-forge');
const fs = require('fs');

// Đọc private key
const privateKeyPem = fs.readFileSync('P:\\app_taixe\\apps\\mobile\\distribution.key', 'utf8');

// Đọc certificate .cer (DER format) và convert sang PEM
const cerDer = fs.readFileSync('C:\\Users\\Megacons\\Downloads\\distribution.cer');
const cerAsn1 = forge.asn1.fromDer(forge.util.createBuffer(cerDer.toString('binary')));
const cert = forge.pki.certificateFromAsn1(cerAsn1);

// Parse private key
const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);

// Tạo PKCS12
const p12Asn1 = forge.pkcs12.toPkcs12Asn1(
  privateKey,
  [cert],
  'namthanh2026',
  { generateLocalKeyId: true, friendlyName: 'distribution' }
);

const p12Der = forge.asn1.toDer(p12Asn1).getBytes();
const p12Buffer = Buffer.from(p12Der, 'binary');

fs.writeFileSync('C:\\Users\\Megacons\\Downloads\\distribution_new.p12', p12Buffer);
console.log('✅ Created distribution_new.p12 (' + p12Buffer.length + ' bytes)');

// Tạo base64
const b64 = p12Buffer.toString('base64');
fs.writeFileSync('C:\\Users\\Megacons\\Downloads\\distribution_b64.txt', b64);
console.log('✅ Created distribution_b64.txt');
