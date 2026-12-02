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
    } else if (
      ['.pbxproj', '.xcscheme', '.plist', '.json'].some(ext => full.endsWith(ext)) ||
      e.name === 'Podfile'
    ) {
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

// 4. Tạo shared xcscheme (bắt buộc để xcodebuild/fastlane tìm được scheme)
const xcprojDir = path.join(iosDir, NEW + '.xcodeproj');
const schemesDir = path.join(xcprojDir, 'xcshareddata', 'xcschemes');
const schemeFile = path.join(schemesDir, NEW + '.xcscheme');

// Đọc BlueprintIdentifier (GUID của target) từ pbxproj
let blueprintId = '';
const pbxprojPath = path.join(xcprojDir, 'project.pbxproj');
if (fs.existsSync(pbxprojPath)) {
  const pbx = fs.readFileSync(pbxprojPath, 'utf8');
  // Tìm dòng: <GUID> /* NamThanhDriver */ = {isa = PBXNativeTarget;
  const m = pbx.match(/([A-F0-9]{24})\s*\/\*\s*NamThanhDriver\s*\*\/\s*=\s*\{[^}]*isa\s*=\s*PBXNativeTarget/);
  if (m) {
    blueprintId = m[1];
    console.log('  found BlueprintIdentifier:', blueprintId);
  } else {
    // fallback: tìm bất kỳ PBXNativeTarget nào
    const m2 = pbx.match(/([A-F0-9]{24})\s*\/\*[^*]*\*\/\s*=\s*\{\s*isa\s*=\s*PBXNativeTarget/);
    if (m2) {
      blueprintId = m2[1];
      console.log('  found BlueprintIdentifier (fallback):', blueprintId);
    }
  }
}

if (!fs.existsSync(schemesDir)) {
  fs.mkdirSync(schemesDir, { recursive: true });
  console.log('  created:', 'xcshareddata/xcschemes/');
}

// Luôn ghi lại scheme file để đảm bảo BlueprintIdentifier đúng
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
console.log('  wrote shared scheme:', NEW + '.xcscheme', blueprintId ? '(with GUID)' : '(no GUID found)');

console.log('✅ Done. Patched ' + renamed + ' files.');
