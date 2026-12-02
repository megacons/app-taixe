#!/usr/bin/env node
/**
 * Rename iOS target từ namthanhmobile → NamThanhDriver
 * Chạy sau prebuild (postinstall) để EAS tìm đúng target
 */
const fs = require('fs');
const path = require('path');

const OLD = 'namthanhmobile';
const NEW = 'NamThanhDriver';
const iosDir = path.join(__dirname, '..', 'ios');

if (!fs.existsSync(iosDir)) {
  console.log('⚠️  ios/ folder not found, skip rename');
  process.exit(0);
}

let renamed = 0;

// 1. Patch tất cả file text trong ios/
function patchDir(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      patchDir(full);
    } else if (['.pbxproj', '.xcscheme', '.plist', 'Podfile', '.json'].some(ext => full.endsWith(ext)) || e.name === 'Podfile') {
      try {
        const content = fs.readFileSync(full, 'utf8');
        if (content.includes(OLD)) {
          fs.writeFileSync(full, content.replace(new RegExp(OLD, 'g'), NEW));
          renamed++;
          console.log('  patched:', full.replace(iosDir, 'ios'));
        }
      } catch (_) {}
    }
  }
}

patchDir(iosDir);

// 2. Rename xcodeproj folder
const oldProj = path.join(iosDir, OLD + '.xcodeproj');
const newProj = path.join(iosDir, NEW + '.xcodeproj');
if (fs.existsSync(oldProj)) {
  fs.renameSync(oldProj, newProj);
  console.log('  renamed:', OLD + '.xcodeproj → ' + NEW + '.xcodeproj');
}

// 3. Rename target source folder
const oldSrc = path.join(iosDir, OLD);
const newSrc = path.join(iosDir, NEW);
if (fs.existsSync(oldSrc)) {
  fs.renameSync(oldSrc, newSrc);
  console.log('  renamed:', OLD + '/ → ' + NEW + '/');
}

console.log('✅ Done. Patched ' + renamed + ' files.');
