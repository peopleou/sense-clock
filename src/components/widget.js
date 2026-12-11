import { SunPanelWidgetElement } from '@sun-panel/micro-app';
import { html, css, nothing } from 'lit';
import { defineFlipCard, ensureSenseFont } from '../lib/flipDigit.js';
import { ClockStore } from '../lib/store.js';
import { senseBackground, weatherIconSvg, monthGrid } from '../lib/visual.js';
import { tempOf, weekday, monthDay, codeIcon } from '../lib/weather.js';
import { lunarInfo } from '../lib/lunar.js';

defineFlipCard();

const pad2 = (n) => String(n).padStart(2, '0');

export class Widget extends SunPanelWidgetElement {
  static properties = {
    spCtx: { type: Object, attribute: false },
    _st: { state: true },
    _w: { state: true },
    _h: { state: true },
    _page: { state: true },
    _flipName: { state: true },
  };

  constructor() {
    super();
    this._st = null;
    this._store = null;
    this._w = 440;
    this._h = 440;
    this._page = 0;
    this._flipSeq = 0;
    this._flipName = 'flipNext';
    this._ro = null;
  }

  async onInitialized() {
    ensureSenseFont(this.spCtx);
    this._store = new ClockStore(this.spCtx);
    this._unsub = this._store.sub((st) => {
      this._st = st;
      this.requestUpdate();
    });
    await this._store.start();
  }

  firstUpdated() {
    try {
      this._ro = new ResizeObserver((entries) => {
        const r = entries[0]?.contentRect;
        if (!r) return;
        const w = Math.round(r.width);
        const h = Math.round(r.height);
        if (w && h && (w !== this._w || h !== this._h)) {
          this._w = w;
          this._h = h;
        }
      });
      this._ro.observe(this);
    } catch {
      /* 无 ResizeObserver 时用默认值 */
    }
  }

  onDisconnected() {
    if (this._unsub) this._unsub();
    this._unsub = null;
    if (this._store) this._store.stop();
    this._store = null;
    if (this._ro) this._ro.disconnect();
    this._ro = null;
  }

  /**
   * 按 Sun-Panel 传入的 gridSize 精确分派布局。
   * 4x4 / 2x2 为白色翻页卡（可点击切页）；4x2 / 2x4 为翻页卡 + 天气；
   * 1x2 为粗体时钟横条；1xfull 为超宽三段式横条。
   * gridSize 缺失时按实测宽高比兜底，保证任何环境下布局正确。
   */
  _layout() {
    const gs = String(this.spCtx?.widgetInfo?.gridSize || '').toLowerCase().trim();
    const w = this._w;
    const h = this._h;
    if (gs === '4x4') return 'flip-full';
    if (gs === '2x2') return 'flip-compact';
    if (gs === '1x2') return 'bar';
    // 2x4（官方尺寸：2 行 × 4 列）：翻页时钟 + 天气，按实测宽高比决定横/竖
    // 4x2 已不在上架尺寸列表内，保留兼容：老卡片升级后仍能正常显示
    if (gs === '2x4' || gs === '4x2') return w >= h ? 'flip-wide' : 'flip-tall';
    if (gs === '1xfull') return 'fullbar';
    // ---- 兜底：按实测尺寸/宽高比判断 ----
    const r = w / Math.max(1, h);
    if (w >= 320 && h >= 320 && Math.abs(r - 1) < 0.4) return 'flip-full';
    if (w >= 170 && h >= 170 && Math.abs(r - 1) < 0.4) return 'flip-compact';
    if (r > 3.2 && w > 600) return 'fullbar';
    if (r > 1.55) return 'flip-wide';
    if (r < 0.78) return 'flip-tall';
    return 'bar';
  }

  _nextPage(e) {
    e?.stopPropagation?.();
    const layout = this._layout();
    const paged = layout === 'flip-full' || layout === 'flip-compact';
    if (!paged) return;
    this._page = (this._page + 1) % 3;
    this._flipSeq += 1;
    this._flipName = this._flipSeq % 2 ? 'flipNext' : 'flipNextB';
  }

  _openConfig(e) {
    e?.stopPropagation?.();
    try {
      this.spCtx.api.window.open({ componentName: 'senseclock-config', title: 'Sense 时钟设置' });
    } catch {
      /* ignore */
    }
  }

  render() {
    const st = this._st;
    if (!st) return html`<div class="root sense"><div class="ph"></div></div>`;
    const { cfg, info, error } = st;
    const bg = senseBackground(info?.kind || 'clear', info?.night === false, cfg.bgStyle);
    const layout = this._layout();
    const paged = layout === 'flip-full' || layout === 'flip-compact';

    let page;
    if (paged) {
      page = this._page === 1 ? this._forecast(st) : this._page === 2 ? this._calendar(st) : this._flipClock(st, layout);
    } else if (layout === 'flip-wide' || layout === 'flip-tall') {
      page = this._flipWide(st, layout);
    } else {
      page = this._boldClock(st, layout);
    }

    return html`
      <div class="root sense" style="background:${bg.css}">
        <div class="glow" style="background:radial-gradient(circle at 50% -16%,${bg.glow},transparent 62%)"></div>
        <div class="page ${paged ? this._flipName : ''}" @click=${this._nextPage}>${page}</div>
        <button class="gear" @click=${this._openConfig} title="设置" aria-label="设置">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#fff" stroke-width="1.8" opacity=".8">
            <circle cx="12" cy="12" r="3.2"></circle>
            <path d="M12 2.6v2.6M12 18.8v2.6M4.5 7.3l2.2 1.3M17.3 15.4l2.2 1.3M4.5 16.7l2.2-1.3M17.3 8.6l2.2-1.3"></path>
          </svg>
        </button>
        ${paged ? html`
          <div class="dots">
            ${[0, 1, 2].map((i) => html`<i class=${i === this._page ? 'on' : ''}></i>`)}
          </div>
        ` : nothing}
        ${error ? html`<div class="err">${error}</div>` : nothing}
      </div>
    `;
  }

  /** 翻页卡布局（仅 4x4 / 2x2）：显式约束信息栏高度，彻底避免 5 天预报被裁切 */
  _flipClock(st, layout) {
    const { cfg, wx, info, now } = st;
    const w = this._w;
    const h = this._h;
    const full = layout === 'flip-full';
    const padX = Math.max(8, Math.min(20, w * 0.05));
    const gapY = 6;

    // 信息栏高度显式预留：4x4 预留足够空间给「天气条 + 5天预报」
    const IH = full
      ? Math.max(118, Math.min(h * 0.35, 170))
      : Math.max(62, Math.min(h * 0.40, 96));

    // 卡片尺寸从剩余高度推算，保证 卡片+信息栏 不超出容器
    const availH = h - 2 * padX - IH - gapY - 6;
    const cardGap = Math.max(6, w * 0.04);
    let cardW = (w - 2 * padX - cardGap) / 2;
    cardW = Math.max(20, Math.min(cardW, availH / 1.02));
    const cardH = cardW * 1.02;
    const fs = cardW * 0.74;
    const cr = Math.max(4, cardW * 0.07);
    const digitStyle = `--cw:${cardW.toFixed(1)}px;--ch:${cardH.toFixed(1)}px;--fs:${fs.toFixed(1)}px;--cr:${cr.toFixed(1)}px;--c:#111;`;

    let hh = now.getUTCHours();
    if (cfg.hour12) hh = hh % 12 || 12;
    const hhStr = pad2(hh);
    const mmStr = pad2(now.getUTCMinutes());

    const t = tempOf(wx?.current?.temp, cfg.unit);
    const hi = tempOf(wx?.daily?.[0]?.tmax, cfg.unit);
    const lo = tempOf(wx?.daily?.[0]?.tmin, cfg.unit);
    const iconSize = Math.max(22, Math.min(IH * 0.44, 60));
    const icon = weatherIconSvg(info?.icon, info?.night === false, Math.round(iconSize));
    const dateStr = `${weekday(now, 'en')}, ${monthDay(now, 'en')}`;

    return html`
      <div class="clock" style="padding:${padX.toFixed(1)}px">
        <div class="cards" style="gap:${cardGap.toFixed(1)}px;margin-bottom:${gapY.toFixed(1)}px">
          <sense-flip-card .value=${hhStr} flip=${cfg.flip ? '1' : '0'} style="${digitStyle}"></sense-flip-card>
          <sense-flip-card .value=${mmStr} flip=${cfg.flip ? '1' : '0'} style="${digitStyle}"></sense-flip-card>
        </div>
        <div class="infobar" style="height:${IH.toFixed(1)}px;border-radius:${Math.max(8, w * 0.03).toFixed(1)}px">
          <div class="ib-main">
            <div class="ib-left">
              <span class="ib-date">${dateStr}</span>
              <span class="ib-city">${cfg.city}</span>
              <span class="ib-desc">${info?.label || ''}</span>
            </div>
            <span class="ib-icon" .innerHTML=${icon}></span>
            <div class="ib-right">
              <span class="ib-temp">${t}<small>°</small></span>
              <span class="ib-hl">${hi}° / ${lo}°</span>
            </div>
          </div>
          ${full ? this._forecastRow(st) : nothing}
        </div>
      </div>
    `;
  }

  /**
   * 4x2：HTC 原版小部件 —— 白色翻页时钟 + 天气信息（横排或竖排自适应）。
   */
  _flipWide(st, layout) {
    const { cfg, wx, info, now } = st;
    const w = this._w;
    const h = this._h;
    const wide = layout === 'flip-wide';

    let hh = now.getUTCHours();
    if (cfg.hour12) hh = hh % 12 || 12;
    const hhStr = pad2(hh);
    const mmStr = pad2(now.getUTCMinutes());

    const t = tempOf(wx?.current?.temp, cfg.unit);
    const hi = tempOf(wx?.daily?.[0]?.tmax, cfg.unit);
    const lo = tempOf(wx?.daily?.[0]?.tmin, cfg.unit);
    const dateStr = `${weekday(now, 'en')}, ${monthDay(now, 'en')}`;
    const desc = info?.label || '';

    const pad = Math.max(8, Math.min(16, Math.min(w, h) * 0.07));
    const gap = Math.max(7, w * 0.028);

    if (wide) {
      // 横排：左侧两张白卡，右侧天气
      const cardH = Math.min(h - 2 * pad, ((w * 0.58) - gap) / 2 / 0.74);
      const cardW = cardH * 0.74;
      const fs = cardW * 0.70;
      const cr = Math.max(5, cardW * 0.07);
      const style = `--cw:${cardW.toFixed(1)}px;--ch:${cardH.toFixed(1)}px;--fs:${fs.toFixed(1)}px;--cr:${cr.toFixed(1)}px;--c:#111;`;
      const isz = Math.max(26, Math.min(52, h * 0.24));
      const icon = weatherIconSvg(info?.icon, info?.night === false, Math.round(isz));
      const tf = Math.max(22, Math.min(40, h * 0.19));
      const divGap = (gap * 1.15).toFixed(1);
      return html`
        <div class="bold flipwide" style="padding:${pad.toFixed(1)}px ${(pad * 0.7).toFixed(1)}px ${pad.toFixed(1)}px ${pad.toFixed(1)}px;gap:0">
          <div class="fw-cards" style="gap:${gap.toFixed(1)}px">
            <sense-flip-card .value=${hhStr} flip=${cfg.flip ? '1' : '0'} style="${style}"></sense-flip-card>
            <sense-flip-card .value=${mmStr} flip=${cfg.flip ? '1' : '0'} style="${style}"></sense-flip-card>
          </div>
          <div class="fw-info" style="margin-left:${divGap}px;padding-left:${divGap}px">
            <span class="fw-city">${cfg.city}</span>
            <span class="fw-date">${dateStr}</span>
            <span class="fw-temp"><span class="bicon" .innerHTML=${icon}></span><span class="btemp" style="font-size:${tf.toFixed(1)}px">${t}<small>°</small></span></span>
            <span class="fw-desc">${desc}</span>
            <span class="fw-hl">${hi}° / ${lo}°</span>
          </div>
        </div>
      `;
    }

    // 竖排：上白卡，下天气 + 5 天预报
    const cardW = Math.min((w - 2 * pad - gap) / 2, (h * 0.30) / 1.05);
    const cardH = cardW * 1.02;
    const fs = cardW * 0.74;
    const cr = Math.max(5, cardW * 0.07);
    const style = `--cw:${cardW.toFixed(1)}px;--ch:${cardH.toFixed(1)}px;--fs:${fs.toFixed(1)}px;--cr:${cr.toFixed(1)}px;--c:#111;`;
    const isz = Math.max(28, Math.min(48, w * 0.20));
    const icon = weatherIconSvg(info?.icon, info?.night === false, Math.round(isz));
    const days = (wx?.daily || []).slice(0, 5);
    return html`
      <div class="bold fliptall" style="padding:${pad.toFixed(1)}px;gap:${gap.toFixed(1)}px">
        <div class="ft-cards" style="gap:${gap.toFixed(1)}px">
          <sense-flip-card .value=${hhStr} flip=${cfg.flip ? '1' : '0'} style="${style}"></sense-flip-card>
          <sense-flip-card .value=${mmStr} flip=${cfg.flip ? '1' : '0'} style="${style}"></sense-flip-card>
        </div>
        <div class="ft-bar">
          <span class="ft-line">
            <span class="bicon" .innerHTML=${icon}></span>
            <span class="btemp">${t}<small>°</small></span>
            <span class="ft-hl">${hi}°/${lo}°</span>
          </span>
          <span class="ft-city">${cfg.city} · ${desc}</span>
        </div>
        <div class="ft-list">
          ${days.map(
            (d, i) => html`
              <span class="ft-row">
                <span class="ft-name">${i === 0 ? '今天' : weekday(d.date, 'en')}</span>
                <span class="ft-ico" .innerHTML=${weatherIconSvg(codeIcon(d.code), true, 18)}></span>
                <span class="ft-temp">${tempOf(d.tmax, cfg.unit)}°/${tempOf(d.tmin, cfg.unit)}°</span>
              </span>
            `,
          )}
        </div>
      </div>
    `;
  }

  /** 粗体时钟布局（1x2 横条 / 1xfull 超宽横条）：静态高清晰数字，无翻页效果 */
  _boldClock(st, layout) {
    const { cfg, wx, info, now } = st;
    const w = this._w;
    const h = this._h;

    let hh = now.getUTCHours();
    if (cfg.hour12) hh = hh % 12 || 12;
    const hhStr = pad2(hh);
    const mmStr = pad2(now.getUTCMinutes());

    const t = tempOf(wx?.current?.temp, cfg.unit);
    const hi = tempOf(wx?.daily?.[0]?.tmax, cfg.unit);
    const lo = tempOf(wx?.daily?.[0]?.tmin, cfg.unit);
    const dateStr = `${weekday(now, 'en')}, ${monthDay(now, 'en')}`;
    const city = cfg.city || '';
    const desc = info?.label || '';

    // 1xfull：超宽横条 —— 左翻页时钟 | 7 天天气 | 右侧日期 + 农历节气
    if (layout === 'fullbar') {
      const days = (wx?.daily || []).slice(0, 7);
      const lun = lunarInfo(now);
      const pad = Math.max(5, Math.min(12, h * 0.085));
      const cardW = Math.min((h - 2 * pad) / 1.14, 74);
      const fs = cardW * 0.78;
      const cr = Math.max(4, cardW * 0.07);
      const style = `--cw:${cardW.toFixed(1)}px;--ch:${(cardW * 1.14).toFixed(1)}px;--fs:${fs.toFixed(1)}px;--cr:${cr.toFixed(1)}px;--c:#111;`;
      const isz = Math.max(20, Math.min(36, h * 0.30));
      const ymd = `${now.getUTCFullYear()}年${now.getUTCMonth() + 1}月${now.getUTCDate()}日`;
      const lunar = lun.month && lun.dayName ? `农历${lun.month}${lun.dayName}` : '';
      const gz = lun.yearName ? `${lun.yearName}年 · ${lun.zodiac}` : '';
      const term = lun.todayTerm ? `今日${lun.todayTerm}` : lun.nextTerm ? `下个节气 ${lun.nextTerm}` : '';
      // 右侧三行：字号随卡片高度自适应，保证 110px 高度内三行完整不裁切
      const ymdFs = Math.max(13, Math.min(17, h * 0.155));
      const subFs = Math.max(10, Math.min(12.5, h * 0.112));
      const line2 = [weekday(now), lunar].filter(Boolean).join(' · ');
      const line3 = [gz, term].filter(Boolean).join(' · ');
      return html`
        <div class="bold fullbar" style="padding:${pad.toFixed(1)}px 8px ${pad.toFixed(1)}px 12px">
          <div class="fb-clock">
            <sense-flip-card .value=${hhStr} flip=${cfg.flip ? '1' : '0'} style="${style}"></sense-flip-card>
            <sense-flip-card .value=${mmStr} flip=${cfg.flip ? '1' : '0'} style="${style}"></sense-flip-card>
          </div>
          <div class="fb-forecast">
            ${days.map(
              (d, i) => html`
                <div class="fb-fc-day">
                  <span class="fb-fc-name">${i === 0 ? '今天' : weekday(d.date, 'en')}</span>
                  <span class="fb-fc-ico" .innerHTML=${weatherIconSvg(codeIcon(d.code), true, isz)}></span>
                  <span class="fb-fc-t">${tempOf(d.tmax, cfg.unit)}°<i>/${tempOf(d.tmin, cfg.unit)}°</i></span>
                </div>
              `,
            )}
          </div>
          <div class="fb-day" style="font-size:${subFs.toFixed(1)}px">
            <span class="fb-ymd" style="font-size:${ymdFs.toFixed(1)}px">${ymd}</span>
            ${line2 ? html`<span class="fb-l2">${line2}</span>` : nothing}
            ${line3 ? html`<span class="fb-l3">${line3}</span>` : nothing}
          </div>
        </div>
      `;
    }

    // 1x2 / 4x2 横条：左侧粗体时钟，右侧天气 + 日期
    // 字号同时受高度与宽度约束，避免窄条把天气挤出卡片
    const compactBar = w < 340;
    const fs = Math.max(24, Math.min(66, h * 0.6, w * (compactBar ? 0.21 : 0.16)));
    const isz = Math.max(20, Math.min(46, h * 0.4));
    const icon = weatherIconSvg(info?.icon, info?.night === false, Math.round(isz));
    return html`
      <div class="bold bar ${compactBar ? 'compact' : ''}">
        <div class="bclock" style="font-size:${fs.toFixed(1)}px">
          <span>${hhStr}</span><i>:</i><span>${mmStr}</span>
        </div>
        <div class="bwx">
          <div class="bwx-line1">
            <span class="bcity">${city}</span>
            <span class="bdate">${dateStr}</span>
          </div>
          <div class="bwx-line2">
            <span class="bicon" .innerHTML=${icon}></span>
            <span class="btemp">${t}<small>°</small></span>
            <span class="bdesc">${desc}</span>
            <span class="bhl">${hi}° / ${lo}°</span>
          </div>
        </div>
      </div>
    `;
  }

  _forecastRow(st) {
    const { cfg, wx } = st;
    const days = (wx?.daily || []).slice(0, 5);
    if (!days.length) return nothing;
    return html`
      <div class="fc-row">
        ${days.map(
          (d, i) => html`
            <div class="fc-day">
              <span class="fc-ico" .innerHTML=${weatherIconSvg(codeIcon(d.code), true, 24)}></span>
              <span class="fc-name">${i === 0 ? '今天' : weekday(d.date, 'en')}</span>
              <span class="fc-t">${tempOf(d.tmax, cfg.unit)}°/${tempOf(d.tmin, cfg.unit)}°</span>
            </div>
          `,
        )}
      </div>
    `;
  }

  _forecast(st) {
    const { cfg, wx } = st;
    const w = this._w;
    const h = this._h;
    const u = Math.min(w, h) / 100;
    const pad = Math.max(8, 6 * u);
    const days = wx?.daily || [];
    const rows = Math.max(3, Math.min(7, Math.floor((h - 2 * pad) / Math.max(18, 14 * u))));
    const list = days.slice(0, rows);
    return html`
      <div class="forecast" style="color:#fff;padding:${pad.toFixed(1)}px">
        <div class="fhead" style="font-size:${(7 * u).toFixed(1)}px">未来 ${list.length || 7} 天 · ${cfg.city}</div>
        <div class="flist">
          ${list.length
            ? list.map((d, i) => html`
                <div class="frow" style="font-size:${(6.2 * u).toFixed(1)}px">
                  <span class="fday">${i === 0 ? '今天' : weekday(d.date)}</span>
                  <span class="fico" .innerHTML=${weatherIconSvg(codeIcon(d.code), true, Math.round(11 * u))}></span>
                  <span class="fpop">${d.pop ? d.pop + '%' : ''}</span>
                  <span class="fhi">${tempOf(d.tmax, cfg.unit)}°</span>
                  <span class="flo">${tempOf(d.tmin, cfg.unit)}°</span>
                </div>
              `)
            : html`<div class="fempty">暂无预报数据</div>`}
        </div>
      </div>
    `;
  }

  _calendar(st) {
    const { now } = st;
    const w = this._w;
    const h = this._h;
    const u = Math.min(w, h) / 100;
    const pad = Math.max(8, 6 * u);
    const g = monthGrid(now);
    const cell = Math.min((w - 2 * pad) / 7, (h - 2 * pad - 16 * u) / g.weeks);
    const fs = cell * 0.42;
    return html`
      <div class="calendar" style="color:#fff;padding:${pad.toFixed(1)}px">
        <div class="chead" style="font-size:${(7.5 * u).toFixed(1)}px">${g.year} 年 ${g.month} 月</div>
        <div class="cweek" style="font-size:${(5 * u).toFixed(1)}px;grid-template-columns:repeat(7,1fr)">
          ${['一', '二', '三', '四', '五', '六', '日'].map((x) => html`<span>${x}</span>`)}
        </div>
        <div class="cgrid" style="grid-template-columns:repeat(7,1fr)">
          ${g.cells.map(
            (c) => html`<span class="cell ${c.inMonth ? '' : 'out'} ${c.today ? 'today' : ''}"
              style="height:${cell.toFixed(1)}px;line-height:${cell.toFixed(1)}px;font-size:${fs.toFixed(1)}px">${c.day}</span>`,
          )}
        </div>
      </div>
    `;
  }

  static styles = css`
    :host { display:block; width:100%; height:100%; }
    .root {
      position:relative; width:100%; height:100%; overflow:hidden; border-radius:inherit;
      font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif;
      cursor:pointer; user-select:none; -webkit-user-select:none; color:#fff;
    }
    .sense::after {
      content:''; position:absolute; inset:0; pointer-events:none; border-radius:inherit;
      box-shadow:inset 0 1px 0 rgba(255,255,255,.10), inset 0 0 0 1px rgba(0,0,0,.35);
    }
    .glow { position:absolute; inset:0; pointer-events:none; }
    .page { position:absolute; inset:0; transform-origin:50% 50%; backface-visibility:hidden; }
    .flipNext { animation:flipNext .5s cubic-bezier(.4,.05,.2,1); }
    .flipNextB { animation:flipNextB .5s cubic-bezier(.4,.05,.2,1); }
    @keyframes flipNext { from{ transform:rotateY(-88deg) scale(.94); opacity:.25 } to{ transform:rotateY(0) scale(1); opacity:1 } }
    @keyframes flipNextB { from{ transform:rotateY(88deg) scale(.94); opacity:.25 } to{ transform:rotateY(0) scale(1); opacity:1 } }
    .gear {
      position:absolute; top:7px; right:7px; width:24px; height:24px; border:0; border-radius:50%; z-index:8;
      background:rgba(0,0,0,.28); cursor:pointer; display:flex; align-items:center; justify-content:center;
      opacity:.28; transition:opacity .2s; padding:0;
    }
    .root:hover .gear { opacity:.9; }
    .dots { position:absolute; bottom:7px; right:9px; display:flex; gap:4px; opacity:.6; z-index:8; }
    .dots i { width:5px; height:5px; border-radius:50%; display:block; background:#fff; opacity:.4; }
    .dots i.on { opacity:1; width:12px; border-radius:3px; }
    .err { position:absolute; top:7px; left:8px; font-size:10px; color:#fff; background:rgba(180,40,40,.55); padding:2px 7px; border-radius:8px; opacity:.9; z-index:8; }
    .ph { position:absolute; inset:0; background:linear-gradient(158deg,#414145,#1a1a1d); }

    /* ---------- 翻页卡布局（4x4 / 2x2） ---------- */
    .clock { position:absolute; inset:0; display:flex; flex-direction:column; align-items:stretch; justify-content:center; box-sizing:border-box; }
    .cards { display:flex; align-items:center; justify-content:center; }
    .infobar {
      background:linear-gradient(180deg,rgba(6,6,8,.86),rgba(14,14,17,.9));
      box-shadow:inset 0 1px 0 rgba(255,255,255,.10), 0 3px 10px rgba(0,0,0,.45);
      padding:6px 10px; overflow:hidden; box-sizing:border-box; display:flex; flex-direction:column;
    }
    .ib-main { flex:1 1 auto; min-height:0; display:flex; align-items:center; justify-content:space-between; gap:6px; }
    .ib-left { display:flex; flex-direction:column; gap:1px; min-width:0; }
    .ib-date { font-family:'SenseRobotoLight','SenseRobotoThin','Helvetica Neue',Arial,sans-serif; font-size:11px; color:#b9bcc4; white-space:nowrap; }
    .ib-city { font-size:16px; font-weight:700; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .ib-desc { font-size:11px; color:#b9bcc4; white-space:nowrap; }
    .ib-icon { flex:0 0 auto; line-height:0; filter:drop-shadow(0 3px 5px rgba(0,0,0,.5)); }
    .ib-icon svg { display:block; }
    .ib-right { display:flex; flex-direction:column; align-items:flex-end; min-width:0; }
    .ib-temp { font-family:'SenseRobotoThin','Helvetica Neue',Arial,sans-serif; font-weight:100; font-size:34px; line-height:1; color:#fff; white-space:nowrap; }
    .ib-temp small { font-size:.5em; vertical-align:super; opacity:.9; }
    .ib-hl { font-family:'SenseRobotoLight','Helvetica Neue',Arial,sans-serif; font-size:12px; color:#c7cad2; white-space:nowrap; }

    .fc-row { flex:0 0 auto; display:grid; grid-template-columns:repeat(5,1fr); gap:2px; margin-top:4px; padding-top:5px; border-top:1px solid rgba(255,255,255,.10); }
    .fc-day { display:flex; flex-direction:column; align-items:center; gap:1px; min-width:0; }
    .fc-ico { line-height:0; }
    .fc-ico svg { display:block; }
    .fc-name { font-family:'SenseRobotoLight','Helvetica Neue',Arial,sans-serif; font-size:10px; color:#cfd2da; }
    .fc-t { font-family:'SenseRobotoLight','Helvetica Neue',Arial,sans-serif; font-size:10px; color:#a9adb7; white-space:nowrap; }

    /* ---------- 粗体时钟布局（1x2 横条 / 1xfull 超宽横条） ---------- */
    .bold { position:absolute; inset:0; display:flex; box-sizing:border-box; color:#fff; }
    .bclock {
      font-family:-apple-system,'Helvetica Neue',Arial,'PingFang SC',sans-serif;
      font-weight:700; line-height:1; letter-spacing:-.035em; white-space:nowrap;
      text-shadow:0 2px 8px rgba(0,0,0,.5);
    }
    .bclock i { font-style:normal; opacity:.62; margin:0 .02em; }
    .bclock span { font-variant-numeric:tabular-nums; }
    .bicon { line-height:0; flex:0 0 auto; filter:drop-shadow(0 2px 5px rgba(0,0,0,.45)); }
    .bicon svg { display:block; }
    .btemp { font-family:-apple-system,'Helvetica Neue',Arial,sans-serif; font-weight:700; line-height:1; white-space:nowrap; }
    .btemp small { font-size:.5em; vertical-align:super; opacity:.9; }
    .bcity { font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }

    /* 1x2 横条：左时钟 + 右天气/日期 */
    .bold.bar { flex-direction:row; align-items:center; gap:14px; padding:8px 16px; }
    .bold.bar .bclock { flex:0 0 auto; }
    .bold.bar .bwx {
      flex:1 1 auto; min-width:0; display:flex; flex-direction:column; justify-content:center; gap:5px;
      padding-left:14px; border-left:1px solid rgba(255,255,255,.16); height:72%;
    }
    .bwx-line1 { display:flex; align-items:baseline; gap:10px; min-width:0; }
    .bwx-line1 .bcity { font-size:15px; }
    .bwx-line1 .bdate { font-family:'SenseRobotoLight','Helvetica Neue',Arial,sans-serif; font-size:12px; color:#b9bcc4; white-space:nowrap; }
    .bwx-line2 { display:flex; align-items:center; gap:9px; min-width:0; }
    .bwx-line2 .btemp { font-size:30px; }
    .bwx-line2 .bdesc { font-size:12px; color:#cfd2da; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .bwx-line2 .bhl { font-family:'SenseRobotoLight','Helvetica Neue',Arial,sans-serif; font-size:12px; color:#c7cad2; white-space:nowrap; margin-left:auto; }

    /* ---------- 4x2：翻页卡 + 天气 ---------- */
    .bold.flipwide { flex-direction:row; align-items:center; }
    .bold.flipwide .fw-cards { display:flex; align-items:center; justify-content:center; flex:0 0 auto; }
    .fw-info {
      flex:1 1 auto; min-width:0; display:flex; flex-direction:column; gap:2px; justify-content:center;
      border-left:1px solid rgba(255,255,255,.18); overflow:hidden;
    }
    .fw-city { font-size:18px; font-weight:700; line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .fw-date { font-family:'SenseRobotoLight','Helvetica Neue',Arial,sans-serif; font-size:11px; color:#b9bcc4; white-space:nowrap; }
    .fw-temp { display:flex; align-items:center; gap:8px; margin:2px 0; }
    .fw-temp .btemp { font-family:'SenseRobotoThin','Helvetica Neue',Arial,sans-serif; font-weight:100; }
    .fw-desc { font-size:12px; color:#e2e6ee; white-space:nowrap; }
    .fw-hl { font-family:'SenseRobotoLight','Helvetica Neue',Arial,sans-serif; font-size:12px; color:#b9bcc4; white-space:nowrap; }

    .bold.fliptall { flex-direction:column; align-items:stretch; }
    .bold.fliptall .ft-cards { display:flex; align-items:center; justify-content:center; flex:0 0 auto; }
    .ft-bar {
      flex:0 0 auto; display:flex; flex-direction:column; align-items:center; gap:2px;
      background:rgba(0,0,0,.30); border-radius:12px; padding:8px 6px;
    }
    .ft-line { display:flex; align-items:center; gap:8px; }
    .ft-line .btemp { font-family:'SenseRobotoThin','Helvetica Neue',Arial,sans-serif; font-weight:100; font-size:30px; }
    .ft-hl { font-family:'SenseRobotoLight','Helvetica Neue',Arial,sans-serif; font-size:12px; color:#c7cad2; }
    .ft-city { font-size:12px; color:#d6dae2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%; }
    .ft-list { flex:1 1 auto; min-height:0; display:flex; flex-direction:column; justify-content:space-evenly; }
    .ft-row { display:flex; align-items:center; gap:6px; }
    .ft-name { font-size:11px; color:#cfd2da; flex:0 0 34px; }
    .ft-ico { line-height:0; flex:0 0 auto; }
    .ft-temp { font-family:'SenseRobotoLight','Helvetica Neue',Arial,sans-serif; font-size:11px; color:#b9bcc4; margin-left:auto; white-space:nowrap; }

    /* ---------- 1xfull 超宽横条：翻页时钟 | 7天预报 | 日期农历 ---------- */
    .bold.fullbar { flex-direction:row; align-items:center; gap:0; }
    .fb-clock { flex:0 0 auto; display:flex; align-items:center; gap:10px; padding-right:14px; border-right:1px solid rgba(255,255,255,.14); }
    .fb-forecast {
      flex:1 1 auto; min-width:0; display:grid; grid-template-columns:repeat(7,1fr);
      align-items:center; padding:0 12px; border-right:1px solid rgba(255,255,255,.14);
    }
    .fb-fc-day { display:flex; flex-direction:column; align-items:center; gap:3px; min-width:0; }
    .fb-fc-name { font-family:'SenseRobotoLight','Helvetica Neue',Arial,sans-serif; font-size:11px; color:#d5d8e0; white-space:nowrap; }
    .fb-fc-ico { line-height:0; }
    .fb-fc-ico svg { display:block; }
    .fb-fc-t { font-family:'SenseRobotoLight','Helvetica Neue',Arial,sans-serif; font-size:11px; color:#f0f3f8; white-space:nowrap; }
    .fb-fc-t i { color:#9ea4b0; font-style:normal; }
    .fb-day {
      flex:0 0 auto; min-width:0; max-width:32%; display:flex; flex-direction:column; gap:2px;
      justify-content:center; align-items:flex-start; padding-left:14px; line-height:1.2;
    }
    .fb-ymd { font-weight:600; line-height:1.15; white-space:nowrap; }
    .fb-l2 { color:#d3d7df; line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%; }
    .fb-l3 { color:#a9adb7; line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%; }

    /* 窄横条(1x2)：压缩间距与字号，隐藏次要信息，保证时钟+天气完整 */
    .bold.bar.compact { gap:8px; padding:6px 10px; }
    .bold.bar.compact .bwx { padding-left:8px; gap:2px; height:80%; }
    .compact .bwx-line1 { gap:6px; }
    .compact .bwx-line1 .bcity { font-size:12px; }
    .compact .bwx-line1 .bdate { font-size:10px; }
    .compact .bwx-line2 { gap:5px; }
    .compact .bwx-line2 .btemp { font-size:20px; }
    .compact .bwx-line2 .bdesc { display:none; }
    .compact .bwx-line2 .bhl { font-size:10px; }

    /* ---------- 预报页 / 月历页（仅翻页尺寸） ---------- */
    .forecast { position:absolute; inset:0; display:flex; flex-direction:column; }
    .fhead { font-weight:600; opacity:.9; margin-bottom:6px; }
    .flist { flex:1; display:flex; flex-direction:column; justify-content:space-around; min-height:0; }
    .frow { display:grid; grid-template-columns:1.5fr 1.3fr .7fr .8fr .8fr; align-items:center; gap:2px; }
    .frow > span { white-space:nowrap; overflow:hidden; }
    .fico { display:flex; align-items:center; justify-content:center; line-height:0; }
    .fpop { opacity:.65; font-size:.85em; }
    .fhi { font-weight:700; text-align:right; }
    .flo { opacity:.65; text-align:right; }
    .fempty { opacity:.7; font-size:12px; text-align:center; margin:auto; }

    .calendar { position:absolute; inset:0; display:flex; flex-direction:column; }
    .chead { font-weight:600; opacity:.92; margin-bottom:6px; text-align:center; }
    .cweek { display:grid; text-align:center; opacity:.7; margin-bottom:3px; }
    .cgrid { flex:1; display:grid; grid-auto-rows:1fr; align-items:center; }
    .cell { display:block; text-align:center; border-radius:50%; }
    .cell.out { opacity:.28; }
    .cell.today { background:rgba(255,255,255,.9); color:#1b1b1e; font-weight:700; }
  `;
}

