/**
 * 微应用配置文件 —— HTC Sense 翻页时钟天气（Sun-Panel 微应用）
 */

export default {
  appJsonVersion: '1.1',
  author: 'peopleou',
  microAppId: 'peopleou-senseclock',
  version: '1.0.0',
  entry: 'main.js',
  icon: 'icon.png',
  debug: false,

  appInfo: {
    appName: '$t:APP_NAME',
    description: '$t:APP_DESCRIPTION',
    networkDescription: '$t:NETWORK_DESCRIPTION',
  },

  locales: {
    'zh-CN': 'zh-CN.json',
    'en-US': 'en-US.json',
  },

  defaultLocale: 'zh-CN',

  permissions: ['network', 'dataNode'],
  // 天气走 Open-Meteo 公共 API，需要放开域名白名单
  networkDomains: ['*'],

  dataNodes: {
    config: {
      scope: 'user',
      isPublic: false,
    },
  },
};
