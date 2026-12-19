// Upload APNs key mới lên Expo qua EAS CLI output
// Key: MPH6R9K3P5, Team: 7KDFGX98DB, Environment: Sandbox & Production
const { execSync } = require('child_process');
const os = require('os'), path = require('path'), fs = require('fs'), https = require('https');

const p8 = fs.readFileSync('./AuthKey_MPH6R9K3P5.p8', 'utf8').trim();
const keyId = 'MPH6R9K3P5';
const teamId = '7KDFGX98DB';

console.log('Key ID:', keyId);
console.log('Team ID:', teamId);
console.log('P8 length:', p8.length);
console.log('P8 preview:', p8.slice(0, 50));
