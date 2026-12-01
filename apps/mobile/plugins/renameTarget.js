/**
 * Custom Expo config plugin: rename iOS target từ namthanhmobile → NamThanhDriver
 * Dùng withDangerousMod để patch file sau khi prebuild tạo xong
 */
const { withDangerousMod } = require('@expo/config-plugins');
const path = require('path');
const fs = require('fs');

const withRenameTarget = (config) => {
  return withDangerousMod(config, [
    'ios',
    async (config) => {
      const projectRoot = config.modRequest.projectRoot;
      const pbxprojPath = path.join(
        projectRoot,
        'ios',
        'namthanhmobile.xcodeproj',
        'project.pbxproj'
      );

      if (fs.existsSync(pbxprojPath)) {
        let content = fs.readFileSync(pbxprojPath, 'utf8');
        const count = (content.match(/namthanhmobile/g) || []).length;
        content = content.replace(/namthanhmobile/g, 'NamThanhDriver');
        fs.writeFileSync(pbxprojPath, content);

        // Rename xcodeproj folder
        const oldXcodeproj = path.join(projectRoot, 'ios', 'namthanhmobile.xcodeproj');
        const newXcodeproj = path.join(projectRoot, 'ios', 'NamThanhDriver.xcodeproj');
        if (fs.existsSync(oldXcodeproj)) {
          fs.renameSync(oldXcodeproj, newXcodeproj);
        }

        // Rename xcschemes folder if exists
        const schemesDir = path.join(projectRoot, 'ios', 'NamThanhDriver.xcodeproj', 'xcshareddata', 'xcschemes');
        if (fs.existsSync(schemesDir)) {
          const oldScheme = path.join(schemesDir, 'namthanhmobile.xcscheme');
          const newScheme = path.join(schemesDir, 'NamThanhDriver.xcscheme');
          if (fs.existsSync(oldScheme)) {
            let schemeContent = fs.readFileSync(oldScheme, 'utf8');
            schemeContent = schemeContent.replace(/namthanhmobile/g, 'NamThanhDriver');
            fs.writeFileSync(newScheme, schemeContent);
            fs.unlinkSync(oldScheme);
          }
        }

        // Also rename the target folder inside ios/
        const oldTargetDir = path.join(projectRoot, 'ios', 'namthanhmobile');
        const newTargetDir = path.join(projectRoot, 'ios', 'NamThanhDriver');
        if (fs.existsSync(oldTargetDir)) {
          fs.renameSync(oldTargetDir, newTargetDir);
        }

        console.log(`✅ Renamed ${count} occurrences: namthanhmobile → NamThanhDriver`);
      } else {
        // Try to find and patch any pbxproj
        const iosDir = path.join(projectRoot, 'ios');
        if (fs.existsSync(iosDir)) {
          const entries = fs.readdirSync(iosDir);
          entries.forEach(entry => {
            if (entry.endsWith('.xcodeproj')) {
              const pbx = path.join(iosDir, entry, 'project.pbxproj');
              if (fs.existsSync(pbx)) {
                let content = fs.readFileSync(pbx, 'utf8');
                content = content.replace(/namthanhmobile/g, 'NamThanhDriver');
                fs.writeFileSync(pbx, content);
                console.log(`✅ Patched ${pbx}`);

                // Rename folder
                const newEntry = entry.replace('namthanhmobile', 'NamThanhDriver');
                if (entry !== newEntry) {
                  fs.renameSync(path.join(iosDir, entry), path.join(iosDir, newEntry));
                }
              }
            }
          });
        }
      }

      return config;
    },
  ]);
};

module.exports = withRenameTarget;
