/**
 * 农历 / 节气 / 干支
 *
 * 农历月日与干支年由浏览器内置 ICU 中国历（Intl ca-chinese）计算，跨平台准确；
 * 节气按通用「寿星公式」推算，仅用于展示「今日/下一个节气」名称。
 */

const DAY_CN = [
  '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
];

const ZODIAC = {
  子: '鼠', 丑: '牛', 寅: '虎', 卯: '兔', 辰: '龙', 巳: '蛇',
  午: '马', 未: '羊', 申: '猴', 酉: '鸡', 戌: '狗', 亥: '猪',
};

const TERMS = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨',
  '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑',
  '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至',
];

/** 21 世纪各节气 C 值（寿星公式） */
const C21 = [
  5.4055, 20.12, 3.87, 18.73, 5.63, 20.646, 4.81, 20.1,
  5.52, 21.04, 5.678, 21.37, 7.108, 22.83, 7.5, 23.13,
  7.646, 23.042, 8.318, 23.438, 7.438, 22.36, 7.18, 21.94,
];

/** 某年第 i 个节气所在的「日」 */
function termDay(year, i) {
  const y = year - 2000;
  if (y < 0 || y > 99) return null;
  return Math.floor(y * 0.2422 + C21[i]) - Math.floor((y - 1) / 4);
}

/** 生成某年全部节气（按时间升序） */
function termsOfYear(year) {
  const out = [];
  for (let i = 0; i < TERMS.length; i += 1) {
    const day = termDay(year, i);
    if (!day) continue;
    out.push({ name: TERMS[i], month: Math.floor(i / 2) + 1, day, date: new Date(Date.UTC(year, Math.floor(i / 2), day)) });
  }
  return out;
}

/**
 * 解析日期对应的农历信息。
 * 传入的 Date 使用其 UTC 字段代表「城市本地时间」（与 store 中的 now 一致）。
 * @returns {{month:string, dayName:string, yearName:string, zodiac:string, todayTerm:string, nextTerm:string}}
 */
export function lunarInfo(date) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const day = d.getUTCDate();

  let month = '';
  let dayName = '';
  let yearName = '';

  try {
    const fmt = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', {
      year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC',
    });
    const parts = fmt.formatToParts(new Date(Date.UTC(y, m, day)));
    const pick = (t) => parts.find((p) => p.type === t)?.value || '';
    month = pick('month');
    const dn = parseInt(pick('day'), 10);
    if (Number.isFinite(dn) && dn >= 1 && dn <= 30) dayName = DAY_CN[dn - 1];
    yearName = pick('yearName');
  } catch {
    /* 环境不支持中国历：留空，调用方降级显示公历 */
  }

  const zodiac = yearName ? ZODIAC[yearName.slice(-1)] || '' : '';

  // 节气：今日 / 下一个
  const target = Date.UTC(y, m, day);
  const list = [...termsOfYear(y - 1), ...termsOfYear(y), ...termsOfYear(y + 1)];
  let todayTerm = '';
  let nextTerm = '';
  for (const t of list) {
    const ts = t.date.getTime();
    if (ts === target) todayTerm = t.name;
    else if (ts > target && !nextTerm) nextTerm = t.name;
  }

  return { month, dayName, yearName, zodiac, todayTerm, nextTerm };
}
