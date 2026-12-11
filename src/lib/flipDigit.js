/**
 * 经典 HTC Sense 翻页数字卡片
 *
 * <sense-flip-card>：一张白色卡片显示两位数字（时 / 分各一张），十位与个位各自独立翻页。
 *                   白色银渐变 + 水平中缝 + 投影，数字为 Roboto Thin 极细黑体（HTC 原版风格）。
 *
 * 结构参考自经典翻页时钟 APK，配色与字体按 HTC Sense 原版重制。
 * 纯自定义元素 + Shadow DOM，命令式控制动画，避免被 Lit 重渲染打断。
 * 动画结束用 animationend / animationcancel 事件回收，不使用原生定时器。
 */

const CARD_TAG = 'sense-flip-card';

/** 把 Roboto 字体注册到当前文档（全局一次），URL 基于宿主的静态资源根路径 */
let _fontReady = false;
export function ensureSenseFont(spCtx) {
  if (_fontReady || typeof document === 'undefined') return;
  _fontReady = true;
  let base = spCtx?.staticPath || '/';
  if (!base.endsWith('/')) base += '/';
  const faces = [
    ['SenseRobotoThin', 'roboto-thin.ttf', '100'],
    ['SenseRobotoLight', 'roboto-light.ttf', '300'],
  ];
  // 只走 FontFace API，不向宿主文档注入全局 <style>，避免影响 Sun-Panel 自身样式
  if (!document.fonts?.add || typeof FontFace !== 'function') return;
  for (const [family, file, weight] of faces) {
    try {
      document.fonts.add(new FontFace(family, `url("${base}fonts/${file}") format("truetype")`, {
        weight,
        style: 'normal',
        display: 'swap',
      }));
    } catch {
      /* 单个字体注册失败时退回系统字体，不影响显示 */
    }
  }
}

const CARD_CSS = `
:host{ display:inline-block; line-height:0; }
.card{
  position:relative; display:inline-flex; box-sizing:border-box;
  width:var(--cw,140px); height:var(--ch,150px);
  border-radius:var(--cr,10px); overflow:hidden;
  background:linear-gradient(180deg,#ffffff 0%,#fdfdfd 47%,#ededed 50%,#f7f7f7 53%,#fbfbfb 100%);
  box-shadow:0 5px 12px rgba(0,0,0,.55), 0 1px 2px rgba(0,0,0,.3), inset 0 0 0 1px rgba(0,0,0,.10), inset 0 1px 0 rgba(255,255,255,.95);
}
.cell{
  position:relative; flex:1 1 0; height:100%; min-width:0; overflow:hidden;
}
.upper,.lower,.flap{
  position:absolute; left:0; width:100%; height:50%; overflow:hidden;
}
.upper{ top:0; } .lower{ bottom:0; }
.upper span,.lower span,.flap span{
  position:absolute; left:0; width:100%; height:var(--ch,150px);
  line-height:var(--ch,150px); text-align:center; display:block;
  font-family:'SenseRobotoThin','Helvetica Neue',Arial,sans-serif;
  font-weight:100; font-size:var(--fs,120px); color:var(--c,#111111);
  letter-spacing:-.02em; -webkit-font-smoothing:antialiased;
}
.upper span{ top:0; } .lower span{ bottom:0; }
.flap{ z-index:3; backface-visibility:hidden; -webkit-backface-visibility:hidden; }
/* 静止态两片翻页均折起隐藏，避免空片遮住数字造成「重叠/错位」 */
.upper-flap{ top:0; transform-origin:50% 100%; transform:rotateX(-90deg); box-shadow:0 1px 2px rgba(0,0,0,.12); }
.upper-flap span{ top:0; }
.lower-flap{ bottom:0; transform-origin:50% 0; transform:rotateX(90deg); box-shadow:0 -1px 2px rgba(0,0,0,.12); }
.lower-flap span{ bottom:0; }
.seam{
  position:absolute; left:0; right:0; top:50%; height:2px; margin-top:-1px; z-index:6; pointer-events:none;
  background:rgba(0,0,0,.34); box-shadow:0 1px 0 rgba(255,255,255,.85);
}
.cell.anim .upper-flap{ animation:fcUp .22s ease-in forwards; }
.cell.anim .lower-flap{ animation:fcDn .22s .22s ease-out forwards; }
@keyframes fcUp{ from{transform:rotateX(0)} to{transform:rotateX(-90deg)} }
@keyframes fcDn{ from{transform:rotateX(90deg)} to{transform:rotateX(0)} }
`;

class SenseFlipCard extends HTMLElement {
  static get observedAttributes() { return ['value']; }

  constructor() {
    super();
    this._value = '';
    this._cur = ['', ''];
    // 每个 cell 的动画收敛回调（animationend / animationcancel 时触发）
    this._settle = [null, null];
    const root = this.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = CARD_CSS;
    root.appendChild(style);
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="cell"><div class="upper"><span></span></div><div class="lower"><span></span></div><div class="flap upper-flap"><span></span></div><div class="flap lower-flap"><span></span></div></div>
      <div class="cell"><div class="upper"><span></span></div><div class="lower"><span></span></div><div class="flap upper-flap"><span></span></div><div class="flap lower-flap"><span></span></div></div>
      <div class="seam"></div>
    `;
    root.appendChild(card);
    this._card = card;
    this._cells = Array.from(card.querySelectorAll('.cell')).map((el) => ({
      el,
      upper: el.querySelector('.upper span'),
      lower: el.querySelector('.lower span'),
      fup: el.querySelector('.upper-flap span'),
      fdn: el.querySelector('.lower-flap span'),
      flap: el.querySelector('.lower-flap'),
    }));
  }

  get value() { return this._value; }
  set value(v) {
    const s = v == null ? '' : String(v).padStart(2, '0').slice(-2);
    if (s === this._value) return;
    const old = this._value;
    this._value = s;
    const anim = this.getAttribute('flip') !== '0' && old.length === 2;
    for (let i = 0; i < 2; i += 1) {
      const next = s[i] || '0';
      const prev = old[i] || '';
      this._applyCell(i, next, prev, anim);
      this._cur[i] = next;
    }
  }

  attributeChangedCallback(name, _o, n) { if (name === 'value') this.value = n; }

  connectedCallback() {
    this._renderRest(this._value || '00');
  }

  disconnectedCallback() {
    for (let i = 0; i < 2; i += 1) this._unbind(i);
  }

  _unbind(i) {
    const c = this._cells[i];
    const fn = this._settle[i];
    if (!fn) return;
    c.flap.removeEventListener('animationend', fn);
    c.flap.removeEventListener('animationcancel', fn);
    this._settle[i] = null;
  }

  _renderCellRest(i, ch) {
    const c = this._cells[i];
    this._unbind(i);
    c.upper.textContent = ch;
    c.lower.textContent = ch;
    c.el.classList.remove('anim');
  }

  _renderRest(v) {
    for (let i = 0; i < 2; i += 1) this._renderCellRest(i, v[i] || '0');
    this._cur = [v[0] || '0', v[1] || '0'];
  }

  _applyCell(i, next, prev, animate) {
    const c = this._cells[i];
    this._unbind(i);
    if (!animate || !prev || prev === next) { this._renderCellRest(i, next); return; }
    // 静止：上半=新，下半=旧；翻页上片=旧上半，翻页下片=新下半
    c.upper.textContent = next;
    c.lower.textContent = prev;
    c.fup.textContent = prev;
    c.fdn.textContent = next;
    c.el.classList.remove('anim');
    void c.el.offsetWidth;
    c.el.classList.add('anim');
    // 下半翻页片是最后结束的动画，等它结束（或被取消）再收敛为静止态
    const settle = () => this._renderCellRest(i, next);
    this._settle[i] = settle;
    c.flap.addEventListener('animationend', settle, { once: true });
    c.flap.addEventListener('animationcancel', settle, { once: true });
  }
}

export function defineFlipCard() {
  if (!customElements.get(CARD_TAG)) customElements.define(CARD_TAG, SenseFlipCard);
}
