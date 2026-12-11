import { SunPanelPageElement } from '@sun-panel/micro-app';
import { html, css } from 'lit';
import { loadConfig } from '../lib/config.js';
import { defineSettingsPanel } from './settingsPanel.js';

defineSettingsPanel();

/** 设置窗口 */
export class WidgetConfig extends SunPanelPageElement {
  static properties = {
    spCtx: { type: Object, attribute: false },
    cfg: { state: true },
  };

  constructor() {
    super();
    this.cfg = null;
  }

  async onInitialized(info = {}) {
    try {
      this.cfg = await loadConfig(this.spCtx.api, info?.widgetInfo?.config || this.spCtx?.widgetInfo?.config);
    } catch {
      this.cfg = {};
    }
  }

  _done() {
    this.spCtx?.api?.timer?.setTimeout(() => {
      try {
        this.spCtx.api.window.close();
      } catch {
        /* ignore */
      }
    }, 900);
  }

  render() {
    return html`
      <div class="wrap">
        <sense-settings-panel .spCtx=${this.spCtx} .cfg=${this.cfg} @saved=${this._done}></sense-settings-panel>
      </div>
    `;
  }

  static styles = css`
    :host { display:block; height:100%; background:#0b1020; }
    .wrap { height:100%; overflow:hidden; }
  `;
}
