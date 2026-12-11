/**
 * 天气数据模块 —— Open-Meteo 公共 API（经 Sun-Panel SDK 网络透传）
 *
 * 无 API Key、无个人数据。地理编码 + 当前天气 + 7 天预报。
 * 结果按坐标缓存在 localCache.user，避免频繁请求。
 */

const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FC_URL = 'https://api.open-meteo.com/v1/forecast';
const CACHE_PREFIX = 'senseclock:wx:';

/** SDK 网络透传可能返回字符串、对象或带 data 包装的结构，统一拆成 JSON 对象 */
function unwrap(res) {
  let j = res;
  if (typeof j === 'string') {
    try {
      j = JSON.parse(j);
    } catch {
      return null;
    }
  }
  if (!j || typeof j !== 'object') return null;
  if (j.data && typeof j.data === 'object') return j.data;
  if (j.body && typeof j.body === 'string') {
    try {
      return JSON.parse(j.body);
    } catch {
      /* fall through */
    }
  }
  return j;
}

async function httpGet(api, url, timeout = 9000) {
  if (!api?.network?.request) throw new Error('当前环境不支持网络请求');
  const res = await api.network.request({
    request: {
      targetUrl: url,
      method: 'GET',
      headers: { Accept: 'application/json', 'Accept-Encoding': 'identity' },
      timeout,
    },
  });
  return unwrap(res);
}

/**
 * WMO weather code → 展示信息
 * kind: clear | cloud | rain | snow | storm | fog —— 用于背景与主题色
 */
const CODE_MAP = {
  0: { label: '晴', kind: 'clear', icon: 'sun' },
  1: { label: '大致晴朗', kind: 'clear', icon: 'sun-cloud' },
  2: { label: '局部多云', kind: 'cloud', icon: 'sun-cloud' },
  3: { label: '阴', kind: 'cloud', icon: 'cloud' },
  45: { label: '雾', kind: 'fog', icon: 'fog' },
  48: { label: '冻雾', kind: 'fog', icon: 'fog' },
  51: { label: '小毛毛雨', kind: 'rain', icon: 'drizzle' },
  53: { label: '毛毛雨', kind: 'rain', icon: 'drizzle' },
  55: { label: '大毛毛雨', kind: 'rain', icon: 'drizzle' },
  56: { label: '冻毛毛雨', kind: 'rain', icon: 'drizzle' },
  57: { label: '强冻毛毛雨', kind: 'rain', icon: 'drizzle' },
  61: { label: '小雨', kind: 'rain', icon: 'rain' },
  63: { label: '中雨', kind: 'rain', icon: 'rain' },
  65: { label: '大雨', kind: 'rain', icon: 'rain' },
  66: { label: '冻雨', kind: 'rain', icon: 'rain' },
  67: { label: '强冻雨', kind: 'rain', icon: 'rain' },
  71: { label: '小雪', kind: 'snow', icon: 'snow' },
  73: { label: '中雪', kind: 'snow', icon: 'snow' },
  75: { label: '大雪', kind: 'snow', icon: 'snow' },
  77: { label: '雪粒', kind: 'snow', icon: 'snow' },
  80: { label: '阵雨', kind: 'rain', icon: 'rain' },
  81: { label: '强阵雨', kind: 'rain', icon: 'rain' },
  82: { label: '暴雨', kind: 'rain', icon: 'rain' },
  85: { label: '阵雪', kind: 'snow', icon: 'snow' },
  86: { label: '强阵雪', kind: 'snow', icon: 'snow' },
  95: { label: '雷阵雨', kind: 'storm', icon: 'storm' },
  96: { label: '雷阵雨伴冰雹', kind: 'storm', icon: 'storm' },
  99: { label: '强雷暴伴冰雹', kind: 'storm', icon: 'storm' },
};

export function weatherInfo(code, isDay = true) {
  const m = CODE_MAP[code] || { label: '未知', kind: 'cloud', icon: 'cloud' };
  return { ...m, label: m.label, night: !isDay };
}

/** WMO code → 图标名（预报列表用，不分昼夜） */
export function codeIcon(code) {
  if (code === 0) return 'sun';
  if (code <= 2) return 'sun-cloud';
  if (code === 3) return 'cloud';
  if (code <= 48) return 'fog';
  if (code <= 67 || (code >= 80 && code <= 82)) return 'rain';
  if (code <= 77 || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'cloud';
}

/** 摄氏度 → 显示温度（整数） */
export function tempOf(celsius, unit) {
  if (!Number.isFinite(celsius)) return '--';
  return Math.round(unit === 'f' ? celsius * 9 / 5 + 32 : celsius);
}

export function unitSymbol(unit) {
  return unit === 'f' ? '°F' : '°C';
}

/** 城市搜索（Open-Meteo Geocoding） */
export async function geocode(api, query) {
  const q = String(query || '').trim();
  if (!q) return [];
  const url = `${GEO_URL}?name=${encodeURIComponent(q)}&count=8&language=zh&format=json`;
  const j = await httpGet(api, url);
  const list = Array.isArray(j?.results) ? j.results : [];
  return list.map((r) => ({
    name: r.name || '',
    lat: Number(r.latitude),
    lon: Number(r.longitude),
    country: r.country || '',
    admin1: r.admin1 || '',
    timezone: r.timezone || '',
  }));
}

/** 拉取并归一化天气数据 */
async function fetchRemote(api, lat, lon) {
  const params = [
    `latitude=${lat}`,
    `longitude=${lon}`,
    'current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,wind_direction_10m',
    'daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset',
    'timezone=auto',
    'forecast_days=7',
  ].join('&');
  const j = await httpGet(api, `${FC_URL}?${params}`);
  if (!j || !j.current) throw new Error('天气数据为空');

  const cur = j.current || {};
  const daily = j.daily || {};
  const days = [];
  const n = Array.isArray(daily.time) ? daily.time.length : 0;
  for (let i = 0; i < n; i += 1) {
    days.push({
      date: daily.time[i],
      code: Number(daily.weather_code?.[i]),
      tmax: Number(daily.temperature_2m_max?.[i]),
      tmin: Number(daily.temperature_2m_min?.[i]),
      pop: Number(daily.precipitation_probability_max?.[i] ?? 0),
      sunrise: daily.sunrise?.[i] || '',
      sunset: daily.sunset?.[i] || '',
    });
  }

  return {
    current: {
      temp: Number(cur.temperature_2m),
      feels: Number(cur.apparent_temperature),
      humidity: Number(cur.relative_humidity_2m),
      code: Number(cur.weather_code),
      isDay: Boolean(cur.is_day),
      wind: Number(cur.wind_speed_10m),
      windDir: Number(cur.wind_direction_10m),
      time: cur.time || '',
    },
    daily: days,
    timezone: j.timezone || '',
    utcOffsetSeconds: Number(j.utc_offset_seconds || 0),
    fetchedAt: Date.now(),
  };
}

/**
 * 取天气（带缓存）。force=true 时跳过缓存。
 * 返回 { ...归一化数据, stale:boolean }；请求失败但有缓存时返回旧数据并标记 stale。
 */
export async function getWeather(api, cfg, force = false) {
  const lat = Number(cfg?.lat);
  const lon = Number(cfg?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('请先设置城市');
  const key = `${CACHE_PREFIX}${lat.toFixed(3)},${lon.toFixed(3)}`;
  const cacheApi = api?.localCache?.user;

  if (!force && cacheApi?.get) {
    try {
      const cached = await cacheApi.get(key);
      if (cached && cached.fetchedAt) {
        const maxAge = Math.max(5, Number(cfg?.refreshMin) || 30) * 60 * 1000;
        if (Date.now() - cached.fetchedAt < maxAge) return { ...cached, stale: false };
      }
    } catch {
      /* ignore */
    }
  }

  try {
    const fresh = await fetchRemote(api, lat, lon);
    if (cacheApi?.set) {
      // 缓存 6 小时兜底；正常刷新由 refreshMin 控制
      cacheApi.set(key, fresh, 6 * 3600).catch(() => {});
    }
    return { ...fresh, stale: false };
  } catch (e) {
    if (cacheApi?.get) {
      try {
        const cached = await cacheApi.get(key);
        if (cached && cached.fetchedAt) return { ...cached, stale: true };
      } catch {
        /* ignore */
      }
    }
    throw e;
  }
}

/** 城市所在的「当前时间」（用 Open-Meteo 返回的 UTC 偏移推算） */
export function cityNow(wx) {
  const offset = Number(wx?.utcOffsetSeconds || 0) * 1000;
  return new Date(Date.now() + offset);
}

/** 星期中文 */
const WEEK_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
export function weekday(date, lang = 'zh') {
  const d = date instanceof Date ? date : new Date(date);
  if (lang === 'en') return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()];
  return WEEK_CN[d.getUTCDay()];
}

/** 「12月11日」/「Dec 11」 */
export function monthDay(date, lang = 'zh') {
  const d = date instanceof Date ? date : new Date(date);
  const m = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  return lang === 'en' ? `${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m-1]} ${day}` : `${m}月${day}日`;
}
