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

// Đọc buildNumber từ app.json để patch vào CFBundleVersion
let BUILD_NUMBER = '15';
try {
  const appJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app.json'), 'utf8'));
  BUILD_NUMBER = appJson.expo?.ios?.buildNumber || '15';
} catch (_) {}
console.log('  buildNumber from app.json:', BUILD_NUMBER);

if (!fs.existsSync(iosDir)) {
  console.log('⚠️  ios/ folder not found, skip rename');
  process.exit(0);
}

let patchedCount = 0;

// Các extension cần patch nội dung
const PATCH_EXTS = ['.pbxproj', '.xcscheme', '.plist', '.entitlements', '.json', '.xcconfig'];

// 1. Patch nội dung tất cả file text trong ios/
function patchFileContent(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    if (content.includes(OLD)) {
      fs.writeFileSync(filePath, content.replace(new RegExp(OLD, 'g'), NEW));
      patchedCount++;
      console.log('  patched:', filePath.replace(iosDir + path.sep, 'ios/'));
    }
  } catch (_) {}
}

function patchDir(dir) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      patchDir(full);
    } else if (PATCH_EXTS.some(ext => e.name.endsWith(ext)) || e.name === 'Podfile') {
      patchFileContent(full);
    }
  }
}

patchDir(iosDir);

// 2. Rename các file có OLD trong tên (vd: namthanhmobile.entitlements → NamThanhDriver.entitlements)
function renameFilesInDir(dir) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      renameFilesInDir(full);
    } else if (e.name.includes(OLD)) {
      const newName = e.name.replace(new RegExp(OLD, 'g'), NEW);
      const newFull = path.join(dir, newName);
      fs.renameSync(full, newFull);
      console.log('  renamed file:', e.name, '→', newName);
    }
  }
}

renameFilesInDir(iosDir);

// 3. Rename xcodeproj folder
const oldProj = path.join(iosDir, OLD + '.xcodeproj');
const newProj = path.join(iosDir, NEW + '.xcodeproj');
if (fs.existsSync(oldProj)) {
  fs.renameSync(oldProj, newProj);
  console.log('  renamed:', OLD + '.xcodeproj → ' + NEW + '.xcodeproj');
}

// 4. Rename target source folder
const oldSrc = path.join(iosDir, OLD);
const newSrc = path.join(iosDir, NEW);
if (fs.existsSync(oldSrc)) {
  fs.renameSync(oldSrc, newSrc);
  console.log('  renamed:', OLD + '/ → ' + NEW + '/');
}

// 5. Đảm bảo file .entitlements tồn tại (Xcode sẽ fail nếu pbxproj trỏ đến file không có)
const entitlementsPath = path.join(iosDir, NEW, NEW + '.entitlements');
if (!fs.existsSync(entitlementsPath)) {
  // Tạo file entitlements chuẩn cho app có push notifications
  const entitlementsXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>aps-environment</key>
	<string>production</string>
</dict>
</plist>
`;
  fs.mkdirSync(path.dirname(entitlementsPath), { recursive: true });
  fs.writeFileSync(entitlementsPath, entitlementsXml);
  console.log('  created missing entitlements:', NEW + '/' + NEW + '.entitlements');
} else {
  console.log('  entitlements exists:', NEW + '/' + NEW + '.entitlements ✓');
}

// 6. Tạo/ghi shared xcscheme (bắt buộc để xcodebuild/fastlane tìm được scheme)
const xcprojDir = path.join(iosDir, NEW + '.xcodeproj');
const schemesDir = path.join(xcprojDir, 'xcshareddata', 'xcschemes');
const schemeFile = path.join(schemesDir, NEW + '.xcscheme');

// Đọc BlueprintIdentifier (GUID của PBXNativeTarget) từ pbxproj
let blueprintId = '';
const pbxprojPath = path.join(xcprojDir, 'project.pbxproj');
if (fs.existsSync(pbxprojPath)) {
  const pbx = fs.readFileSync(pbxprojPath, 'utf8');
  // Pattern: 13B07F861A680F5B00A75B9A /* NamThanhDriver */ = { isa = PBXNativeTarget;
  const m = pbx.match(/([0-9A-F]{24})\s*\/\*\s*NamThanhDriver\s*\*\/\s*=\s*\{[^{]*isa\s*=\s*PBXNativeTarget/s);
  if (m) {
    blueprintId = m[1];
    console.log('  found BlueprintIdentifier:', blueprintId);
  } else {
    const m2 = pbx.match(/([0-9A-F]{24})\s*\/\*[^*]+\*\/\s*=\s*\{[^{]*isa\s*=\s*PBXNativeTarget/s);
    if (m2) {
      blueprintId = m2[1];
      console.log('  found BlueprintIdentifier (fallback):', blueprintId);
    }
  }
}

if (!fs.existsSync(schemesDir)) {
  fs.mkdirSync(schemesDir, { recursive: true });
  console.log('  created dir: xcshareddata/xcschemes/');
}

const schemeXml = `<?xml version="1.0" encoding="UTF-8"?>
<Scheme
   LastUpgradeVersion = "1600"
   version = "1.3">
   <BuildAction
      parallelizeBuildables = "YES"
      buildImplicitDependencies = "YES">
      <BuildActionEntries>
         <BuildActionEntry
            buildForTesting = "YES"
            buildForRunning = "YES"
            buildForProfiling = "YES"
            buildForArchiving = "YES"
            buildForAnalyzing = "YES">
            <BuildableReference
               BuildableIdentifier = "primary"
               BlueprintIdentifier = "${blueprintId}"
               BuildableName = "${NEW}.app"
               BlueprintName = "${NEW}"
               ReferencedContainer = "container:${NEW}.xcodeproj">
            </BuildableReference>
         </BuildActionEntry>
      </BuildActionEntries>
   </BuildAction>
   <TestAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      shouldUseLaunchSchemeArgsEnv = "YES">
      <Testables>
      </Testables>
   </TestAction>
   <LaunchAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      launchStyle = "0"
      useCustomWorkingDirectory = "NO"
      ignoresPersistentStateOnLaunch = "NO"
      debugDocumentVersioning = "YES"
      debugServiceExtension = "internal"
      allowLocationSimulation = "YES">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
         <BuildableReference
            BuildableIdentifier = "primary"
            BlueprintIdentifier = "${blueprintId}"
            BuildableName = "${NEW}.app"
            BlueprintName = "${NEW}"
            ReferencedContainer = "container:${NEW}.xcodeproj">
         </BuildableReference>
      </BuildableProductRunnable>
   </LaunchAction>
   <ProfileAction
      buildConfiguration = "Release"
      shouldUseLaunchSchemeArgsEnv = "YES"
      savedToolIdentifier = ""
      useCustomWorkingDirectory = "NO"
      debugDocumentVersioning = "YES">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
         <BuildableReference
            BuildableIdentifier = "primary"
            BlueprintIdentifier = "${blueprintId}"
            BuildableName = "${NEW}.app"
            BlueprintName = "${NEW}"
            ReferencedContainer = "container:${NEW}.xcodeproj">
         </BuildableReference>
      </BuildableProductRunnable>
   </ProfileAction>
   <AnalyzeAction
      buildConfiguration = "Debug">
   </AnalyzeAction>
   <ArchiveAction
      buildConfiguration = "Release"
      revealArchiveInOrganizer = "YES">
   </ArchiveAction>
</Scheme>
`;

fs.writeFileSync(schemeFile, schemeXml);
console.log('  wrote shared scheme:', NEW + '.xcscheme', blueprintId ? '(GUID: ' + blueprintId + ')' : '(WARNING: no GUID)');

// 7. Fix bundle ID rác trong pbxproj
// Expo prebuild sinh test target với bundle ID "com.anonymous.-NamThanhDriver"
// EAS cố gán provisioning profile cho nó → không khớp → build fail
// Patch tất cả bundle ID rác thành đúng bundle ID
const CORRECT_BUNDLE_ID = 'com.namthanh.driver';
const BAD_BUNDLE_PATTERNS = [
  /com\.anonymous\.-NamThanhDriver/g,
  /com\.anonymous\.-namthanhmobile/g,
  /com\.anonymous\.[^"'\s]*/g,
];

if (fs.existsSync(pbxprojPath)) {
  let pbx = fs.readFileSync(pbxprojPath, 'utf8');
  let changed = false;
  for (const pattern of BAD_BUNDLE_PATTERNS) {
    if (pattern.test(pbx)) {
      pbx = pbx.replace(pattern, CORRECT_BUNDLE_ID);
      changed = true;
    }
  }
  if (changed) {
    fs.writeFileSync(pbxprojPath, pbx);
    console.log('  fixed bad bundle IDs in project.pbxproj → ' + CORRECT_BUNDLE_ID);
  } else {
    console.log('  bundle IDs in pbxproj OK');
  }
}

// 8. Patch CFBundleVersion trong Info.plist để altool gửi đúng build number
const infoPlistPath = path.join(iosDir, NEW, 'Info.plist');
if (fs.existsSync(infoPlistPath)) {
  let plist = fs.readFileSync(infoPlistPath, 'utf8');
  // Thay CFBundleVersion bằng BUILD_NUMBER
  const before = plist;
  plist = plist.replace(
    /(<key>CFBundleVersion<\/key>\s*<string>)[^<]*(<\/string>)/,
    '$1' + BUILD_NUMBER + '$2'
  );
  if (plist !== before) {
    fs.writeFileSync(infoPlistPath, plist);
    console.log('  patched CFBundleVersion in Info.plist →', BUILD_NUMBER);
  } else {
    console.log('  CFBundleVersion not found in Info.plist (will be set by Xcode)');
  }
}

// 9. In ra danh sách file trong ios/ để debug
console.log('\n📁 ios/ structure after rename:');
function listDir(dir, indent) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
  for (const e of entries) {
    const rel = path.join(dir, e.name).replace(iosDir + path.sep, '');
    if (e.isDirectory()) {
      console.log(indent + '📁 ' + e.name + '/');
      if (indent.length < 4) listDir(path.join(dir, e.name), indent + '  ');
    } else {
      console.log(indent + '📄 ' + e.name);
    }
  }
}
listDir(iosDir, '  ');

console.log('\n✅ Done. Patched ' + patchedCount + ' files.');
