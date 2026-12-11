/**
 * 设置面板：城市 / 显示 / 背景 / 翻页
 * 定时器统一走 SDK 的 api.timer（审核要求，禁止原生 setTimeout）。
 */
import { LitElement, html, css, nothing } from 'lit';
import { DEFAULTS, normalizeConfig, saveConfig } from '../lib/config.js';
import { geocode, getWeather } from '../lib/weather.js';

const ELEMENT = 'sense-settings-panel';

export class SettingsPanel extends LitElement {
  static properties = {
    spCtx: { attribute: false },
    cfg: { attribute: false },
    // 表单
    city: { state: true },
    results: { state: true },
    searching: { state: true },
    unit: { state: true },
    hour12: { state: true },
    flip: { state: true },
    bgStyle: { state: true },
    refreshMin: { state: true },
    // 状态
    busy: { state: true },
    status: { state: true },
    saved: { state: true },
  };

  constructor() {
    super();
    this.city = '';
    this.results = [];
    this.searching = false;
    this.unit = DEFAULTS.unit;
    this.hour12 = DEFAULTS.hour12;
    this.flip = DEFAULTS.flip;
    this.bgStyle = DEFAULTS.bgStyle;
    this.refreshMin = DEFAULTS.refreshMin;
    this.busy = false;
    this.status = '';
    this.saved = false;
    this._coords = { lat: DEFAULTS.lat, lon: DEFAULTS.lon };
    this._loaded = false;
    this._searchTimer = null;
  }

  disconnectedCallback() {
    if (this._searchTimer) this.spCtx?.api?.timer?.clearTimeout(this._searchTimer);
    this._searchTimer = null;
    super.disconnectedCallback();
  }

  willUpdate(changed) {
    if (changed.has('cfg') && this.cfg && !this._loaded) {
      const c = normalizeConfig(this.cfg);
      this.city = c.city;
      this.unit = c.unit;
      this.hour12 = c.hour12;
      this.flip = c.flip;
      this.bgStyle = c.bgStyle;
      this.refreshMin = c.refreshMin;
      this._coords = { lat: c.lat, lon: c.lon };
      this._loaded = true;
    }
  }

  _form() {
    return normalizeConfig({
      city: this.city,
      lat: this._coords.lat,
      lon: this._coords.lon,
      unit: this.unit,
      hour12: this.hour12,
      flip: this.flip,
      bgStyle: this.bgStyle,
      refreshMin: this.refreshMin,
    });
  }

  _onCity(e) {
    this.city = e.target.value;
    this.saved = false;
    const timer = this.spCtx?.api?.timer;
    if (this._searchTimer) timer?.clearTimeout(this._searchTimer);
    this._searchTimer = null;
    const q = this.city.trim();
    if (!q) {
      this.results = [];
      this.searching = false;
      return;
    }
    this.searching = true;
    this._searchTimer = timer?.setTimeout(() => this._doSearch(q), 350) ?? null;
    if (!timer) this._doSearch(q);
  }

  async _doSearch(q) {
    try {
      const list = await geocode(this.spCtx?.api, q);
      this.results = list.slice(0, 8);
    } catch {
      this.results = [];
    } finally {
      this.searching = false;
    }
  }

  _pick(r) {
    this.city = r.name;
    this._coords = { lat: r.lat, lon: r.lon };
    this.results = [];
    this.status = `已选择：${r.name}${r.admin1 ? ' · ' + r.admin1 : ''}${r.country ? ' · ' + r.country : ''}`;
  }

  async _save() {
    this.busy = true;
    this.status = '正在保存…';
    try {
      const cfg = this._form();
      const info = this.spCtx?.widgetInfo;
      const saved = await saveConfig(this.spCtx?.api, cfg, info);
      this._coords = { lat: saved.lat, lon: saved.lon };
      this.saved = true;
      this.status = '✓ 已保存';
      this.dispatchEvent(new CustomEvent('saved', { bubbles: true, composed: true }));
    } catch (e) {
      this.status = `✗ 保存失败：${e?.message || e}`;
    } finally {
      this.busy = false;
    }
  }

  async _testWeather() {
    this.status = '正在获取天气…';
    try {
      const wx = await getWeather(this.spCtx?.api, this._form(), true);
      const t = Math.round(wx.current.temp);
      this.status = `✓ 天气正常：${t}°，${wx.daily?.length || 0} 天预报`;
    } catch (e) {
      this.status = `✗ ${e?.message || '天气获取失败'}`;
    }
  }

  _toggle(key) {
    return (e) => {
      this[key] = e.target.checked;
      this.saved = false;
    };
  }

  render() {
    return html`
      <div class="wrap">
        <div class="section">
          <div class="label">城市</div>
          <input
            class="input"
            .value=${this.city}
            @input=${this._onCity}
            placeholder="输入城市名，如 北京 / Shanghai"
          />
          ${this.searching ? html`<div class="hint">搜索中…</div>` : nothing}
          ${this.results.length
            ? html`<div class="results">
                ${this.results.map(
                  (r) => html`<button class="result" @click=${() => this._pick(r)}>
                    <b>${r.name}</b>
                    <span>${r.admin1 ? r.admin1 + ' · ' : ''}${r.country}</span>
                  </button>`,
                )}
              </div>`
            : nothing}
          <div class="hint">坐标 ${Number(this._coords.lat).toFixed(2)}, ${Number(this._coords.lon).toFixed(2)}</div>
        </div>

        <div class="section">
          <div class="label">显示</div>
          <div class="row">
            <span>温度单位</span>
            <div class="seg">
              <button class=${this.unit === 'c' ? 'on' : ''} @click=${() => { this.unit = 'c'; this.saved = false; }}>°C</button>
              <button class=${this.unit === 'f' ? 'on' : ''} @click=${() => { this.unit = 'f'; this.saved = false; }}>°F</button>
            </div>
          </div>
          ${this._check('12 小时制', this.hour12, this._toggle('hour12'))}
          ${this._check('数字翻页动画', this.flip, this._toggle('flip'))}
          <div class="row">
            <span>天气刷新</span>
            <select class="select" .value=${String(this.refreshMin)} @change=${(e) => { this.refreshMin = Number(e.target.value); this.saved = false; }}>
              <option value="10">10 分钟</option>
              <option value="30">30 分钟</option>
              <option value="60">1 小时</option>
              <option value="120">2 小时</option>
            </select>
          </div>
        </div>

        <div class="section">
          <div class="label">背景主题</div>
          <div class="themes">
            ${[
              { v: 'auto', t: '跟随天气', c: 'linear-gradient(135deg,#2a6fd6,#5aa7e6,#bfe3f5)' },
              { v: 'clear', t: '晴朗', c: 'linear-gradient(135deg,#2a6fd6,#bfe3f5)' },
              { v: 'cloud', t: '多云', c: 'linear-gradient(135deg,#6f86a8,#d6e0ec)' },
              { v: 'rain', t: '雨天', c: 'linear-gradient(135deg,#3a5068,#93a9bd)' },
              { v: 'snow', t: '雪天', c: 'linear-gradient(135deg,#8fa6bd,#eef4fa)' },
              { v: 'night', t: '夜空', c: 'linear-gradient(135deg,#0b1a3a,#3a3f78)' },
            ].map(
              (x) => html`<button class="theme ${this.bgStyle === x.v ? 'on' : ''}" @click=${() => { this.bgStyle = x.v; this.saved = false; }}>
                <span class="swatch" style="background:${x.c}"></span>
                <span>${x.t}</span>
              </button>`,
            )}
          </div>
        </div>

        ${this.status ? html`<div class="status ${this.saved ? 'ok' : ''}">${this.status}</div>` : nothing}

        <div class="actions">
          <button class="btn ghost" @click=${this._testWeather} ?disabled=${this.busy}>测试天气</button>
          <button class="btn primary" @click=${this._save} ?disabled=${this.busy}>${this.busy ? '保存中…' : '保存'}</button>
        </div>
      </div>
    `;
  }

  _check(label, checked, onChange) {
    return html`<label class="row check">
      <span>${label}</span>
      <input type="checkbox" .checked=${checked} @change=${onChange} />
    </label>`;
  }

  static styles = css`
    :host { display:block; height:100%; color:#e8edf7; }
    .wrap { padding:18px 20px 24px; height:100%; overflow-y:auto; box-sizing:border-box;
      font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif;
      background:linear-gradient(160deg,#101733,#0b1020); }
    .section { margin-bottom:18px; }
    .label { font-size:12px; letter-spacing:.08em; color:#8fa2c8; text-transform:uppercase; margin-bottom:10px; font-weight:600; }
    .input { width:100%; box-sizing:border-box; padding:11px 12px; border-radius:9px; border:1px solid #2b3a5c;
      background:#151d36; color:#fff; font-size:14px; outline:none; }
    .input:focus { border-color:#4f78d8; }
    .hint { font-size:11px; color:#7d8fb5; margin-top:6px; }
    .results { margin-top:8px; border:1px solid #2b3a5c; border-radius:9px; overflow:hidden; }
    .result { display:flex; justify-content:space-between; width:100%; padding:9px 12px; background:#151d36;
      color:#dfe7f6; border:0; border-bottom:1px solid #232e4b; cursor:pointer; font-size:13px; text-align:left; }
    .result:last-child { border-bottom:0; }
    .result:hover { background:#1c2746; }
    .result span { color:#8fa2c8; font-size:11px; }
    .row { display:flex; align-items:center; justify-content:space-between; padding:8px 0; font-size:13px; }
    .check input { -webkit-appearance:none; appearance:none; margin:0; width:18px; height:18px; flex:0 0 auto;
      border:1px solid #3c4d75; border-radius:5px; background:#151d36; cursor:pointer; position:relative;
      transition:background .15s, border-color .15s; }
    .check input:hover { border-color:#5570a8; }
    .check input:checked { background:#4f78d8; border-color:#4f78d8; }
    .check input:checked::after { content:''; position:absolute; left:5px; top:1.5px; width:4px; height:9px;
      border:2px solid #fff; border-top:0; border-left:0; transform:rotate(42deg); }
    .seg { display:flex; border:1px solid #2b3a5c; border-radius:8px; overflow:hidden; }
    .seg button { padding:6px 16px; background:#151d36; color:#a9b8d6; border:0; cursor:pointer; font-size:13px; }
    .seg button.on { background:#4f78d8; color:#fff; }
    .select { background:#151d36; color:#dfe7f6; border:1px solid #2b3a5c; border-radius:8px; padding:6px 10px; font-size:13px; }
    .themes { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }
    .theme { display:flex; flex-direction:column; align-items:center; gap:6px; padding:8px 4px; border:1px solid #2b3a5c;
      border-radius:10px; background:#151d36; color:#a9b8d6; cursor:pointer; font-size:11px; }
    .theme.on { border-color:#5a86ec; color:#fff; box-shadow:0 0 0 1px #5a86ec inset; }
    .swatch { width:100%; height:26px; border-radius:6px; }
    .status { font-size:12px; padding:8px 10px; border-radius:8px; background:#3a2030; color:#ffb3c6; margin-bottom:14px; }
    .status.ok { background:#16352a; color:#8ce0b4; }
    .actions { display:flex; gap:10px; }
    .btn { flex:1; padding:11px; border-radius:9px; border:0; font-size:14px; cursor:pointer; font-weight:600; }
    .btn.ghost { background:#1c2746; color:#c8d5ef; }
    .btn.primary { background:linear-gradient(135deg,#4f78d8,#3a5fc0); color:#fff; }
    .btn:disabled { opacity:.55; cursor:default; }
  `;
}

export function defineSettingsPanel() {
  if (!customElements.get(ELEMENT)) customElements.define(ELEMENT, SettingsPanel);
}
