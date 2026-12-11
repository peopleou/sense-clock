/**
 * 组件配置文件 —— HTC Sense 翻页时钟天气
 * 组件名全局不可重复
 */

import { Widget as ClockWidget } from '../src/components/widget.js';
import { WidgetConfig as ClockConfig } from '../src/components/widgetConfig.js';
import { MainPage as ClockMain } from '../src/components/mainPage.js';

export default {
  // =======================
  // 页面注册
  // =======================
  pages: {
    'senseclock-config': {
      component: ClockConfig,
      background: '#0b1020',
      backgroundDark: '#0b1020',
      headerTextColor: '#ffffff',
      headerTextColorDark: '#ffffff',
      width: 600,
      height: 720,
      move: true,
      resize: true,
    },

    'senseclock-main': {
      component: ClockMain,
      type: 'main',
      background: '#0b1020',
      backgroundDark: '#0b1020',
      headerTextColor: '#ffffff',
      headerTextColorDark: '#ffffff',
      width: 1120,
      height: 760,
      showFullscreenBtn: true,
      resize: true,
      move: true,
    },
  },

  // =======================
  // 小部件（卡片）注册
  // =======================
  widgets: {
    'senseclock-widget': {
      component: ClockWidget,
      configComponentName: 'senseclock-config',
      size: ['4x4', '4x2', '2x4', '2x2', '1x2', '1xfull'],
      background: '',
      widgetName: '$t:WIDGET_NAME',
      widgetDescription: '$t:WIDGET_DESC',
      sort: 10,
    },
  },
};
