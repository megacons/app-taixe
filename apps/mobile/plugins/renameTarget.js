/**
 * Custom Expo config plugin: rename iOS target từ namthanhmobile → NamThanhDriver
 * Chạy trong quá trình prebuild, trước khi EAS assign provisioning profile
 */
const { withXcodeProject } = require('@expo/config-plugins');

const withRenameTarget = (config) => {
  return withXcodeProject(config, (config) => {
    const xcodeProject = config.modResults;
    const OLD_NAME = 'namthanhmobile';
    const NEW_NAME = 'NamThanhDriver';

    // Lấy tất cả targets
    const targets = xcodeProject.pbxNativeTargetSection();
    
    Object.keys(targets).forEach(key => {
      const target = targets[key];
      if (target && target.name) {
        const name = typeof target.name === 'string' 
          ? target.name 
          : target.name.replace(/"/g, '');
        
        if (name === OLD_NAME || name === `"${OLD_NAME}"`) {
          target.name = `"${NEW_NAME}"`;
          target.productName = `"${NEW_NAME}"`;
          console.log(`✅ Renamed target: ${OLD_NAME} → ${NEW_NAME}`);
        }
      }
    });

    // Rename trong build configurations
    const buildConfigs = xcodeProject.pbxXCBuildConfigurationSection();
    Object.keys(buildConfigs).forEach(key => {
      const config2 = buildConfigs[key];
      if (config2 && config2.buildSettings) {
        const settings = config2.buildSettings;
        if (settings.PRODUCT_NAME === OLD_NAME || settings.PRODUCT_NAME === `"${OLD_NAME}"`) {
          settings.PRODUCT_NAME = `"${NEW_NAME}"`;
        }
        if (settings.SWIFT_OBJC_BRIDGING_HEADER && 
            settings.SWIFT_OBJC_BRIDGING_HEADER.includes(OLD_NAME)) {
          settings.SWIFT_OBJC_BRIDGING_HEADER = 
            settings.SWIFT_OBJC_BRIDGING_HEADER.replace(new RegExp(OLD_NAME, 'g'), NEW_NAME);
        }
      }
    });

    return config;
  });
};

module.exports = withRenameTarget;
