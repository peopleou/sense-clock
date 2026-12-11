/**
 * 共享数据控制器：配置 + 天气 + 定时刷新 + 配置变更感知。
 * 卡片与主页面各自持有一个实例，通过 subscribe 拿到状态。
 */
import { loadConfig, configRev, normalizeConfig } from './config.js';
import { getWeather, cityNow, weatherInfo } from './weather.js';

export class ClockStore {
  constructor(spCtx) {
    this.spCtx = spCtx;
    this.api = spCtx?.api;
    this.state = {
      cfg: normalizeConfig({}),
      wx: null,
      now: new Date(),
      info: weatherInfo(0, true),
      loading: true,
      error: '',
    };
    this._subs = new Set();
    this._rev = 0;
    this._clockTimer = null;
    this._wxTimer = null;
    this._revTimer = null;
    this._started = false;
  }

  sub(fn) {
    this._subs.add(fn);
    fn(this.state);
    return () => this._subs.delete(fn);
  }

  _emit() {
    for (const fn of this._subs) fn(this.state);
  }

  _patch(p) {
    this.state = { ...this.state, ...p };
    this._emit();
  }

  async start() {
    if (this._started) return;
    this._started = true;
    await this.reload();

    // 每秒走时
    this._clockTimer = this.api?.timer?.setInterval(() => {
      this._patch({ now: cityNow(this.state.wx) });
    }, 1000);

    // 天气定时刷新
    this._scheduleWeather();

    // 配置变更感知（跨文档）
    this._rev = await configRev(this.api);
    this._revTimer = this.api?.timer?.setInterval(async () => {
      try {
        const rev = await configRev(this.api);
        if (rev !== this._rev) {
          this._rev = rev;
          await this.reload();
        }
      } catch {
        /* ignore */
      }
    }, 1800);
  }

  _scheduleWeather() {
    if (this._wxTimer) this.api?.timer?.clearInterval(this._wxTimer);
    const min = Math.max(5, Number(this.state.cfg?.refreshMin) || 30);
    this._wxTimer = this.api?.timer?.setInterval(() => {
      this.refreshWeather(false).catch(() => {});
    }, min * 60 * 1000);
  }

  async reload() {
    try {
      const cfg = await loadConfig(this.api, this.spCtx?.widgetInfo?.config);
      this._patch({ cfg, loading: true, error: '' });
      this._scheduleWeather();
      await this.refreshWeather(false);
    } catch (e) {
      this._patch({ loading: false, error: e?.message || '加载失败' });
    }
  }

  async refreshWeather(force = true) {
    const cfg = this.state.cfg;
    try {
      const wx = await getWeather(this.api, cfg, force);
      const info = weatherInfo(wx?.current?.code, wx?.current?.isDay);
      this._patch({
        wx,
        info,
        now: cityNow(wx),
        loading: false,
        error: wx?.stale ? '天气数据可能过期' : '',
      });
    } catch (e) {
      this._patch({ loading: false, error: e?.message || '天气获取失败' });
      throw e;
    }
  }

  stop() {    if (this._clockTimer) this.api?.timer?.clearInterval(this._clockTimer);
    if (this._wxTimer) this.api?.timer?.clearInterval(this._wxTimer);
    if (this._revTimer) this.api?.timer?.clearInterval(this._revTimer);
    this._clockTimer = this._wxTimer = this._revTimer = null;
    this._subs.clear();
    this._started = false;
  }
}
