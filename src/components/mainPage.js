import { SunPanelPageElement } from '@sun-panel/micro-app';
import { html, css, nothing } from 'lit';
import { defineFlipCard, ensureSenseFont } from '../lib/flipDigit.js';
import { ClockStore } from '../lib/store.js';
import { senseBackground, weatherIconSvg, monthGrid } from '../lib/visual.js';
import { tempOf, unitSymbol, weekday, monthDay, codeIcon } from '../lib/weather.js';

defineFlipCard();
const pad2 = (n) => String(n).padStart(2, '0');

/** 主展示窗口：大号翻页时钟 + 详细天气 + 7 天预报 + 月历 */
export class MainPage extends SunPanelPageElement {
  static properties = {
    spCtx: { type: Object, attribute: false },
    _st: { state: true },
  };

  constructor() {
    super();
    this._st = null;
    this._store = null;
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

  onDisconnected() {
    if (this._unsub) this._unsub();
    this._unsub = null;
    if (this._store) this._store.stop();
    this._store = null;
  }

  _settings() {
    try {
      this.spCtx.api.window.open({ componentName: 'senseclock-config', title: 'Sense 时钟设置' });
    } catch {
      /* ignore */
    }
  }

  render() {
    const st = this._st;
    if (!st) return html`<div class="root ph"></div>`;
    const { cfg, wx, info, now, error, loading } = st;
    const bg = senseBackground(info?.kind || 'clear', info?.night === false, cfg.bgStyle);

    let hh = now.getUTCHours();
    if (cfg.hour12) hh = hh % 12 || 12;
    const hhStr = pad2(hh);
    const mmStr = pad2(now.getUTCMinutes());

    const cardStyle = '--cw:150px;--ch:153px;--fs:111px;--cr:12px;--c:#111;';
    const icon = weatherIconSvg(info?.icon, info?.night === false, 96);
    const g = monthGrid(now);
    const days = wx?.daily || [];

    return html`
      <div class="root" style="background:${bg.css}">
        <div class="glow" style="background:radial-gradient(circle at 50% -16%,${bg.glow},transparent 62%)"></div>
        ${cfg.bgStyle === 'night' || (cfg.bgStyle === 'auto' && info?.night && info?.kind === 'clear')
          ? html`<div class="stars"></div>`
          : nothing}
        <div class="veil"></div>

        <div class="topbar">
          <span class="brand">SENSE · 天气时钟</span>
          <div class="tools">
            <button @click=${this._settings}>设置</button>
          </div>
        </div>

        <div class="hero">
          <div class="hero-left">
            <div class="clock-meta">
              <span>${weekday(now)} · ${monthDay(now)}</span>
              ${cfg.hour12 ? html`<span class="ampm">${now.getUTCHours() >= 12 ? 'PM' : 'AM'}</span>` : nothing}
            </div>
            <div class="digits">
              <sense-flip-card .value=${hhStr} flip=${cfg.flip ? '1' : '0'} style="${cardStyle}"></sense-flip-card>
              <sense-flip-card .value=${mmStr} flip=${cfg.flip ? '1' : '0'} style="${cardStyle}"></sense-flip-card>
            </div>
            <div class="city">${cfg.city}</div>
          </div>

          <div class="hero-right">
            <div class="wx-icon" .innerHTML=${icon}></div>
            <div class="big-temp">${tempOf(wx?.current?.temp, cfg.unit)}<small>${unitSymbol(cfg.unit)}</small></div>
            <div class="wx-label">${info?.label || '--'}</div>
            <div class="wx-stats">
              <span>体感 ${tempOf(wx?.current?.feels, cfg.unit)}°</span>
              <span>湿度 ${wx?.current?.humidity ?? '--'}%</span>
              <span>风速 ${Math.round(wx?.current?.wind || 0)} km/h</span>
            </div>
          </div>
        </div>

        <div class="lower">
          <div class="panel forecast">
            <div class="ptitle">未来 7 天</div>
            <div class="fgrid">
              ${days.slice(0, 7).map((d, i) => {
                const wi = weatherIconSvg(codeIcon(d.code), true, 34);
                return html`<div class="fcol">
                  <span class="fd">${i === 0 ? '今天' : weekday(d.date)}</span>
                  <span class="fi" .innerHTML=${wi}></span>
                  <span class="fh">${tempOf(d.tmax, cfg.unit)}°</span>
                  <span class="fl">${tempOf(d.tmin, cfg.unit)}°</span>
                </div>`;
              })}
            </div>
          </div>
          <div class="panel cal">
            <div class="ptitle">${g.year} 年 ${g.month} 月</div>
            <div class="cweek">${['一', '二', '三', '四', '五', '六', '日'].map((x) => html`<span>${x}</span>`)}</div>
            <div class="cgrid">
              ${g.cells.map((c) => html`<span class="cell ${c.inMonth ? '' : 'out'} ${c.today ? 'today' : ''}">${c.day}</span>`)}
            </div>
          </div>
        </div>

        ${error ? html`<div class="err">${error} · <a @click=${() => this._store?.refreshWeather(true)}>重试</a></div>` : nothing}
        ${loading && !wx ? html`<div class="loading">天气加载中…</div>` : nothing}
      </div>
    `;
  }

  static styles = css`
    :host { display:block; width:100%; height:100%; }
    .root { position:relative; width:100%; height:100%; box-sizing:border-box; padding:22px 26px; overflow:hidden;
      color:#fff; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif; }
    .root.ph { background:linear-gradient(160deg,#2a6fd6,#bfe3f5); }
    .glow { position:absolute; inset:0; pointer-events:none; }
    .veil { position:absolute; inset:0; background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(0,0,0,.14)); pointer-events:none; }
    .stars { position:absolute; inset:0; opacity:.55; pointer-events:none;
      background-image:radial-gradient(1.6px 1.6px at 12% 18%,#fff,transparent),radial-gradient(1.3px 1.3px at 68% 12%,#fff,transparent),
        radial-gradient(1px 1px at 34% 30%,#fff,transparent),radial-gradient(1.7px 1.7px at 88% 40%,#fff,transparent),
        radial-gradient(1.2px 1.2px at 50% 8%,#fff,transparent),radial-gradient(1px 1px at 78% 58%,#fff,transparent); }
    .topbar,.hero,.lower { position:relative; z-index:2; }
    .topbar { display:flex; justify-content:space-between; align-items:center; }
    .brand { font-size:13px; letter-spacing:.16em; font-weight:600; opacity:.8; }
    .tools { display:flex; gap:8px; }
    .tools button { background:rgba(0,0,0,.2); color:#fff; border:1px solid rgba(255,255,255,.2); border-radius:18px;
      padding:5px 14px; font-size:12px; cursor:pointer; }
    .tools button:hover { background:rgba(255,255,255,.16); }
    .hero { display:flex; justify-content:space-between; align-items:center; gap:24px; padding:26px 0 22px; }
    .hero-left { min-width:0; }
    .clock-meta { display:flex; align-items:center; gap:12px; font-size:16px; opacity:.85; margin-bottom:12px; }
    .ampm { background:rgba(255,255,255,.2); padding:2px 8px; border-radius:10px; font-size:12px; font-weight:700; }
    .digits { display:flex; align-items:center; gap:12px; }
    .city { margin-top:12px; font-size:18px; font-weight:500; opacity:.85; letter-spacing:.04em; }
    .hero-right { display:flex; flex-direction:column; align-items:center; min-width:200px; }
    .wx-icon { line-height:0; filter:drop-shadow(0 4px 10px rgba(0,0,0,.25)); }
    .big-temp { font-size:74px; font-weight:200; line-height:1.05; margin-top:2px; letter-spacing:-.03em; }
    .big-temp small { font-size:26px; vertical-align:super; opacity:.8; margin-left:2px; }
    .wx-label { font-size:16px; opacity:.9; margin-top:-2px; }
    .wx-stats { display:flex; gap:10px; margin-top:12px; font-size:11px; opacity:.8; }
    .wx-stats span { background:rgba(0,0,0,.16); padding:4px 9px; border-radius:12px; white-space:nowrap; }
    .lower { display:grid; grid-template-columns:1.55fr 1fr; gap:16px; margin-top:auto; }
    .panel { background:rgba(8,14,30,.28); border:1px solid rgba(255,255,255,.12); border-radius:14px; padding:14px 16px;
      backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); }
    .ptitle { font-size:13px; font-weight:600; opacity:.85; margin-bottom:10px; letter-spacing:.05em; }
    .fgrid { display:grid; grid-template-columns:repeat(7,1fr); gap:4px; }
    .fcol { display:flex; flex-direction:column; align-items:center; gap:4px; font-size:12px; }
    .fd { opacity:.8; font-size:11px; }
    .fi { line-height:0; }
    .fh { font-weight:700; }
    .fl { opacity:.6; }
    .cweek { display:grid; grid-template-columns:repeat(7,1fr); text-align:center; font-size:11px; opacity:.6; margin-bottom:4px; }
    .cgrid { display:grid; grid-template-columns:repeat(7,1fr); gap:2px; }
    .cell { display:flex; align-items:center; justify-content:center; aspect-ratio:1; border-radius:50%; font-size:12px; }
    .cell.out { opacity:.25; }
    .cell.today { background:#fff; color:#1b2c63; font-weight:700; }
    .err { position:absolute; z-index:3; bottom:10px; left:26px; font-size:12px; background:rgba(180,40,40,.6); padding:5px 12px; border-radius:10px; }
    .err a { cursor:pointer; text-decoration:underline; }
    .loading { position:absolute; z-index:3; inset:0; display:flex; align-items:center; justify-content:center; font-size:14px; opacity:.8; }
  `;
}
