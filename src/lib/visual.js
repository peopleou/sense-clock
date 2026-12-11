/**
 * 视觉资源：天气 SVG 图标 + 昼夜/天气渐变背景
 * 天气图标按 HTC Sense 原版质感重制：立体高光、柔和渐变、写实云团与雨滴。
 */

let _seq = 0;

/**
 * 天气图标（内联 SVG 字符串）。
 * 使用唯一 id 定义渐变，允许多个图标同时出现在页面上而互不干扰。
 * @param {string} icon sun|sun-cloud|cloud|fog|drizzle|rain|snow|storm
 * @param {boolean} isDay 白天/夜晚（太阳或月亮）
 * @param {number} size 像素尺寸
 */
export function weatherIconSvg(icon, isDay = true, size = 64) {
  const s = Math.max(8, Math.round(size));
  _seq += 1;
  const u = `wi${_seq}`;
  const defs = [];

  const lin = (name, stops, x1 = '0', y1 = '0', x2 = '0', y2 = '1') => {
    defs.push(
      `<linearGradient id="${u}${name}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">` +
        stops.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op != null ? ` stop-opacity="${op}"` : ''}/>`).join('') +
        '</linearGradient>',
    );
    return `url(#${u}${name})`;
  };
  const rad = (name, stops, cx = '50%', cy = '50%', r = '50%') => {
    defs.push(
      `<radialGradient id="${u}${name}" cx="${cx}" cy="${cy}" r="${r}">` +
        stops.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op != null ? ` stop-opacity="${op}"` : ''}/>`).join('') +
        '</radialGradient>',
    );
    return `url(#${u}${name})`;
  };

  const sunDisc = rad('sun', [[0, '#FFFEF6'], [26, '#FFE486'], [60, '#FFC02F'], [88, '#F79A12'], [100, '#E07C05']], '38%', '30%', '82%');
  const sunHalo = rad('halo', [[0, '#FFE394', 0.42], [46, '#FFCB5C', 0.18], [78, '#FFB43E', 0.06], [100, '#FFAE36', 0]], '50%', '50%', '50%');
  const moonHalo = rad('mhalo', [[0, '#CFE0FF', 0.22], [55, '#A9C2F0', 0.08], [100, '#8FA9E0', 0]], '50%', '50%', '50%');
  const moonFill = lin('moon', [[0, '#FFFFFF'], [48, '#F4F8FF'], [100, '#C4D2EE']], '0', '0', '1', '1');
  const cloudFill = lin('cloud', [[0, '#FFFFFF'], [38, '#F7FAFE'], [72, '#DDE6F2'], [92, '#B9C6D9'], [100, '#A5B3C7']]);
  const cloudDark = lin('cloudDark', [[0, '#EEF3FA'], [40, '#CFD9E6'], [75, '#A5B3C4'], [100, '#8190A3']]);
  const dropFill = lin('drop', [[0, '#DFF5FF'], [40, '#8FD2F7'], [78, '#4FA5E4'], [100, '#2C79C4']]);
  const boltFill = lin('bolt', [[0, '#FFFBE0'], [42, '#FFDC6B'], [78, '#FFC02F'], [100, '#EE9010']]);

  const sunAt = (cx, cy, r) => `
    <circle cx="${cx}" cy="${cy}" r="${Math.min(31, r * 2.15)}" fill="${sunHalo}"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${sunDisc}"/>
    <ellipse cx="${(cx - r * 0.34).toFixed(1)}" cy="${(cy - r * 0.38).toFixed(1)}" rx="${(r * 0.46).toFixed(1)}" ry="${(r * 0.32).toFixed(1)}"
      fill="#FFFDF2" opacity=".62" transform="rotate(-26 ${(cx - r * 0.34).toFixed(1)} ${(cy - r * 0.38).toFixed(1)})"/>`;

  const moonAt = (cx, cy, r, rot = 0) => `
    <g transform="rotate(${rot} ${cx} ${cy})">
      <circle cx="${cx}" cy="${cy}" r="${(r * 1.5).toFixed(1)}" fill="${moonHalo}"/>
      <path d="M${cx + r * 0.55} ${cy - r}a${r} ${r} 0 1 0 ${r * 0.62} ${r * 1.82}A${r * 1.12} ${r * 1.12} 0 0 1 ${cx + r * 0.55} ${cy - r}z" fill="${moonFill}"/>
      <g fill="#FFF6D2">
        <circle cx="${(cx + r * 0.62).toFixed(1)}" cy="${(cy - r * 1.02).toFixed(1)}" r="1.5"/>
        <circle cx="${(cx + r * 1.12).toFixed(1)}" cy="${(cy - r * 0.28).toFixed(1)}" r="1"/>
      </g>
    </g>`;

  const CLOUD = 'M17.4 46.6c-6.4 0-11.2-4.6-11.2-10.5 0-5.7 4.4-10.4 10.1-10.5C17.8 18.6 23.3 13.5 30.1 13.5c6.6 0 12.1 5 13.2 11.4 5.9.3 10.5 5 10.5 11.1 0 6.2-5 10.6-11.1 10.6H17.4z';
  defs.push(`<clipPath id="${u}clip"><path d="${CLOUD}"/></clipPath>`);
  const cloudAt = (fill, dx = 0, dy = 0, op = 1, sc = 1) => {
    // 以云团中心(32,34)为基准缩放，再整体平移
    const tx = (dx + 32 * (1 - sc)).toFixed(2);
    const ty = (dy + 34 * (1 - sc)).toFixed(2);
    return `<g opacity="${op}" transform="translate(${tx},${ty}) scale(${sc})">
      <path d="${CLOUD}" fill="${fill}"/>
      <g clip-path="url(#${u}clip)">
        <ellipse cx="32" cy="50" rx="26" ry="8" fill="#7C8CA1" opacity=".26"/>
        <ellipse cx="21" cy="27" rx="9" ry="4.6" fill="#FFFFFF" opacity=".5"/>
        <ellipse cx="38" cy="21" rx="7" ry="3.4" fill="#FFFFFF" opacity=".38"/>
      </g>
    </g>`;
  };

  const drops = (n, dark = false) =>
    Array.from({ length: n }, (_, i) => {
      const x = 22 + i * 8.4;
      return `<path d="M${x} 45.4c2.2 3.1 3.5 5.2 3.5 6.9a3.5 3.5 0 0 1-7 0c0-1.7 1.3-3.8 3.5-6.9z" fill="${dropFill}" opacity="${dark ? 0.96 : 0.9}"/>`;
    }).join('');

  const flakes = (n) =>
    Array.from({ length: n }, (_, i) => {
      const x = 22 + i * 8.4;
      const y = 53.5;
      return `<g stroke="#F8FCFF" stroke-width="1.9" stroke-linecap="round" opacity=".96">
        <line x1="${x - 4.2}" y1="${y}" x2="${x + 4.2}" y2="${y}"/>
        <line x1="${x - 2.1}" y1="${y - 3.6}" x2="${x + 2.1}" y2="${y + 3.6}"/>
        <line x1="${x + 2.1}" y1="${y - 3.6}" x2="${x - 2.1}" y2="${y + 3.6}"/>
      </g>`;
    }).join('');

  const bolt = `<path d="M35.2 42.6l-8.6 12.6h6.6l-2.6 8.6 11.3-14.2h-6.8l2.6-7z" fill="${boltFill}"
      stroke="rgba(255,255,255,.5)" stroke-width=".7" stroke-linejoin="round"/>`;

  const fogBands = `
    <g fill="#EAF1FA">
      <rect x="11" y="47.4" width="42" height="2.8" rx="1.4" opacity=".85"/>
      <rect x="15.5" y="53.4" width="33" height="2.8" rx="1.4" opacity=".68"/>
      <rect x="19" y="59" width="26" height="2.4" rx="1.2" opacity=".5"/>
    </g>`;

  let body = '';
  switch (icon) {
    case 'sun':
      body = isDay ? sunAt(32, 32, 15) : moonAt(32, 32, 15);
      break;
    case 'sun-cloud':
      body = isDay ? sunAt(21, 20.5, 10.4) + cloudAt(cloudFill, 7.5, 9.5, 1, 0.9)
                   : moonAt(20.5, 19.5, 9.6, -12) + cloudAt(cloudFill, 7.5, 9.5, 1, 0.9);
      break;
    case 'cloud':
      body = cloudAt(cloudDark, -1.5, -7.5, 0.55, 0.86) + cloudAt(cloudFill, 3.5, 5.5, 1, 0.96);
      break;
    case 'fog':
      body = cloudAt(cloudFill, 2, -4, 0.96, 0.95) + fogBands;
      break;
    case 'drizzle':
      body = cloudAt(cloudFill, 2, -3, 0.98, 1) + drops(2);
      break;
    case 'rain':
      body = cloudAt(cloudDark, 2, -3, 1, 1) + drops(3, true);
      break;
    case 'snow':
      body = cloudAt(cloudFill, 2, -3, 1, 1) + flakes(3);
      break;
    case 'storm':
      body = cloudAt(cloudDark, 2, -3.5, 1, 1) + bolt + drops(2, true);
      break;
    default:
      body = cloudAt(cloudFill, 2, 4, 1, 1);
  }

  return (
    `<svg width="${s}" height="${s}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"` +
    ` style="overflow:visible" aria-hidden="true">` +
    `<defs>${defs.join('')}</defs>${body}</svg>`
  );
}

/**
 * HTC Sense 深色皮革磨砂背景（经典原版质感）。
 * 主体恒为深炭灰，叠加细密颗粒与顶部高光；按天气给极淡的色相点缀。
 */
export function senseBackground(kind = 'clear', isDay = true, forced = 'auto') {
  const tint =
    kind === 'rain' ? '90,120,170' :
    kind === 'snow' ? '170,190,215' :
    kind === 'storm' ? '120,105,170' :
    kind === 'fog' ? '150,155,165' :
    kind === 'cloud' ? '140,148,160' :
    !isDay && (forced === 'night' || (forced === 'auto')) ? '90,105,160' :
    '150,152,158';
  return {
    css:
      `radial-gradient(120% 90% at 50% -18%, rgba(${tint},.20), transparent 62%),` +
      `repeating-linear-gradient(46deg, rgba(255,255,255,.012) 0 2px, rgba(0,0,0,.010) 2px 4px),` +
      `repeating-linear-gradient(-46deg, rgba(255,255,255,.010) 0 2px, rgba(0,0,0,.008) 2px 4px),` +
      `linear-gradient(158deg, #414145 0%, #303034 42%, #212124 74%, #1a1a1d 100%)`,
    glow: `rgba(${tint},.16)`,
  };
}

/** 获取月历网格（周一开头），返回 {cells:[{day,inMonth,today}], weeks} */
export function monthGrid(date) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const today = d.getUTCDate();
  const first = new Date(Date.UTC(y, m, 1));
  const startDow = (first.getUTCDay() + 6) % 7; // 周一=0
  const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const daysPrev = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [];
  for (let i = 0; i < startDow; i += 1) cells.push({ day: daysPrev - startDow + 1 + i, inMonth: false, today: false });
  for (let day = 1; day <= daysInMonth; day += 1) cells.push({ day, inMonth: true, today: day === today });
  let tail = 1;
  while (cells.length % 7 !== 0) cells.push({ day: tail++, inMonth: false, today: false });
  return { cells, year: y, month: m + 1, weeks: Math.ceil(cells.length / 7) };
}
