# Sense 翻页时钟天气 · Sun-Panel 微应用

经典 HTC Sense 风格的翻页时钟天气微应用。机场航班牌式的 split-flap 翻页数字，实时天气与深色皮革磨砂背景。

## 截图

| 4x4 卡片 | 1xfull 通栏 |
|---|---|
| ![4x4](docs/screenshots/01-widget-4x4.png) | ![1xfull](docs/screenshots/02-widget-1xfull.png) |

| 2x4 卡片 | 主展示窗口 | 设置面板 |
|---|---|---|
| ![2x4](docs/screenshots/03-widget-2x4.png) | ![main](docs/screenshots/04-main-window.png) | ![settings](docs/screenshots/05-settings-panel.png) |


## 功能

- **翻页数字时钟**：时/分两张白色翻页卡（Roboto Thin 极细数字、水平中缝、投影），翻页动画可关，支持 12/24 小时制
- **实时天气**：温度、体感、湿度、风速、天气图标与描述；温度单位 °C/°F 可切换
- **深色磨砂背景**：HTC 原版质感的颗粒炭灰底，按天气给极淡色相点缀
- **点击翻页**：4x4 / 2x2 卡片点击在「时钟 → 7天预报 → 月历」三页间切换（3D 翻页动效）
- **主展示窗口**：大号翻页时钟 + 详细天气 + 7 天预报 + 月历
- **城市设置**：输入城市名即搜（Open-Meteo 地理编码，支持中文名）
- **多尺寸卡片**：4x4（翻页+天气+5天预报）/ 2x2（翻页+天气）/ 2x4（翻页+天气，宽高比自动横竖）/ 1x2（粗体时钟+天气）/ 1xfull（翻页时钟 + 7 天天气 + 日期农历节气）
- **写实天气图标**：日/月/云团/雨滴/雪花/闪电均带渐变与高光，接近 HTC 原版观感
- **农历节气**：由浏览器内置 ICU 中国历计算农历月日与干支，附今日/下一个节气

## 数据来源

仅访问 Open-Meteo 公共 API，无需 Key、不上传个人数据：

- 天气：`https://api.open-meteo.com/v1/forecast`
- 城市搜索：`https://geocoding-api.open-meteo.com/v1/search`

天气结果按坐标缓存在 SDK `localCache.user`，间隔可配（10/30/60/120 分钟），失败时回退到缓存。

## 合规说明（Sun-Panel 微应用审核要求）

业务代码不使用任何受限原生 API，全部走微应用 SDK：

| 能力 | 使用的 SDK 接口 |
|---|---|
| 网络请求 | `api.network.request`（天气 / 地理编码） |
| 配置读写 | `api.dataNode.user.getByKeys / setByKeys` |
| 跨窗口同步 | `api.localCache.user`（配置变更计数） |
| 定时器 | `api.timer.setInterval / clearInterval / setTimeout` |
| 窗口 | `api.window.open` |
| 保存卡片配置 | `api.widget.save` |

- 翻页动画用 `animationend` / `animationcancel` 事件收敛，不使用 `setTimeout`
- 字体注册用 `document.fonts.add(new FontFace(...))`，不向宿主页面注入全局 `<style>`
- 不使用 `localStorage`、`sessionStorage`、`XMLHttpRequest`、`indexedDB`、`document.cookie`、`navigator.clipboard`、`fetch`、`AbortController`、`navigator.geolocation`
- 打包产物中唯一的 `fetch` 来自官方框架 `@sun-panel/micro-app` 内部加载语言包，业务代码无 fetch

## 导入 Sun-Panel

1. 用开发服务器或静态托管暴露项目根目录，得到入口 JS 地址：`http(s)://<host>/dist/main.js`（或开发模式 `/src/main.js`）
2. Sun-Panel v2 → 右上角「应用启动器」→「微应用管理」→「导入开发版微应用」
3. 粘贴入口地址并确定，刷新页面
4. 分组标题「添加小部件图标」→ 选择「Sense 翻页时钟」
5. 点击卡片右上角齿轮（或长按配置）进入设置，搜索城市并保存

正式版可直接导入打包产物 `packages/peopleou-senseclock-1.0.0.zip`。

## 构建

```bash
npm install
npm run dev      # 开发（含 harness 预览）
npm run build    # 构建到 dist/
npm run pack     # 打包 zip 到 packages/
```

预览页 `preview.html` 使用模拟数据展示所有组件效果：`?solo=1xfull` / `?solo=2x4` 按真实像素单看某个尺寸，`?settings=1` 看设置面板。
