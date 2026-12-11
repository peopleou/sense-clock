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
  // 天气走 Open-Meteo 公共 API（无 Key），按官方要求精确声明域名白名单，不使用通配符
  networkDomains: ['api.open-meteo.com', 'geocoding-api.open-meteo.com'],

  dataNodes: {
    config: {
      // 与官方天气示例一致：USER 级别 + 公开可读，保证「公开模式」看板也能读到城市配置
      scope: 'user',
      isPublic: true,
    },
  },
};
