/**
 * 配置与会话存储
 *
 * dataNode.user 的 config 节点字段：
 *   city          : 城市显示名（如「北京」「Shanghai」）
 *   lat / lon     : 城市坐标（地理编码后缓存，避免每次都查）
 *   unit          : 'c' 摄氏度 | 'f' 华氏度
 *   hour12        : 12 小时制
 *   bgStyle       : 'auto' 跟随天气 | 'clear' | 'cloud' | 'rain' | 'snow' | 'night'（强制背景）
 *   flip          : 是否启用翻页动画
 *   refreshMin    : 天气刷新间隔（分钟）
 *
 * 卡片/弹窗/主页面是独立文档，无法共享内存，配置变更计数用 SDK 的 localCache 同步。
 */

export const CFG_NODE = 'config';
const REV_KEY = 'senseclock:cfgRev';
let _revMem = 0;

const CFG_KEYS = ['city', 'lat', 'lon', 'unit', 'hour12', 'bgStyle', 'flip', 'refreshMin'];

export const DEFAULTS = {
  city: '北京',
  lat: 39.9042,
  lon: 116.4074,
  unit: 'c',
  hour12: false,
  bgStyle: 'auto',
  flip: true,
  refreshMin: 30,
};

function emptyConfig() {
  return { ...DEFAULTS };
}

function num(v, dft) {
  const n = Number(v);
  return Number.isFinite(n) ? n : dft;
}

function bool(v, dft) {
  if (v === undefined || v === null || v === '') return dft;
  if (typeof v === 'boolean') return v;
  if (v === 1 || v === '1' || v === 'true') return true;
  if (v === 0 || v === '0' || v === 'false') return false;
  return dft;
}

/** 收敛成一份可直接使用的配置 */
export function normalizeConfig(cfg) {
  const c = cfg || {};
  const unit = c.unit === 'f' ? 'f' : 'c';
  const bgAllowed = ['auto', 'clear', 'cloud', 'rain', 'snow', 'night'];
  return {
    city: String(c.city || '').trim() || DEFAULTS.city,
    lat: num(c.lat, DEFAULTS.lat),
    lon: num(c.lon, DEFAULTS.lon),
    unit,
    hour12: bool(c.hour12, DEFAULTS.hour12),
    bgStyle: bgAllowed.includes(c.bgStyle) ? c.bgStyle : DEFAULTS.bgStyle,
    flip: bool(c.flip, DEFAULTS.flip),
    refreshMin: Math.min(240, Math.max(5, num(c.refreshMin, DEFAULTS.refreshMin))),
  };
}

/** 合并卡片自身配置 + 用户级全局配置（卡片优先） */
export async function loadConfig(platformApi, widgetConfig) {
  const out = emptyConfig();
  const apply = (src) => {
    if (!src || typeof src !== 'object') return;
    for (const k of CFG_KEYS) {
      const v = src[k];
      if (v !== undefined && v !== null && v !== '') out[k] = v;
    }
  };
  if (widgetConfig && typeof widgetConfig === 'object') apply(widgetConfig);
  try {
    const d = platformApi?.dataNode?.user;
    let saved = null;
    if (d?.getByKeys) {
      saved = await d.getByKeys(CFG_NODE, CFG_KEYS);
    } else if (d?.getByKey) {
      saved = {};
      for (const k of CFG_KEYS) {
        try {
          saved[k] = await d.getByKey(CFG_NODE, k);
        } catch {
          /* 未配置 */
        }
      }
    }
    if (saved && typeof saved === 'object') apply(saved);
  } catch {
    /* 首次无配置 */
  }
  return normalizeConfig(out);
}

/** 保存到用户级 dataNode，并（若可用）写一份到卡片 widgetInfo */
export async function saveConfig(platformApi, cfg, widgetInfo) {
  const norm = normalizeConfig(cfg);
  const items = {
    city: norm.city,
    lat: norm.lat,
    lon: norm.lon,
    unit: norm.unit,
    hour12: norm.hour12 ? 1 : 0,
    bgStyle: norm.bgStyle,
    flip: norm.flip ? 1 : 0,
    refreshMin: norm.refreshMin,
  };
  const d = platformApi?.dataNode?.user;
  if (d?.setByKeys) await d.setByKeys(CFG_NODE, items);
  else if (d?.setByKey) {
    for (const [k, v] of Object.entries(items)) await d.setByKey(CFG_NODE, k, v);
  }
  try {
    if (widgetInfo && platformApi?.widget?.save) {
      await platformApi.widget.save({
        ...widgetInfo,
        config: { ...(widgetInfo.config || {}), ...items },
      });
    }
  } catch {
    /* 主页面场景没有 widgetInfo */
  }
  await bumpConfigRev(platformApi);
  return norm;
}

/** 配置变更计数（跨文档同步） */
async function bumpConfigRev(platformApi) {
  _revMem += 1;
  try {
    const c = platformApi?.localCache?.user;
    if (c?.set) await c.set(REV_KEY, _revMem);
  } catch {
    /* ignore */
  }
  return _revMem;
}

export async function configRev(platformApi) {
  try {
    const c = platformApi?.localCache?.user;
    if (c?.get) {
      const v = await c.get(REV_KEY);
      if (v !== undefined && v !== null && v !== '') _revMem = Number(v) || 0;
    }
  } catch {
    /* ignore */
  }
  return _revMem;
}
