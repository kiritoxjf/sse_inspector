# SSE Inspector 开发记录

## 当前状态

已完成可捕获原生 EventSource 与 fetch SSE 的原型。代码位于 `app`，不依赖构建工具或第三方运行时包，可直接作为 Chrome 或 Edge 的“已解压扩展程序”加载。

## 已实现内容

- Manifest V3、DevTools 面板和 Service Worker 通信。
- 用户点击“开始捕获”后，使用 `chrome.debugger` 附加当前检查标签页，并启用 CDP `Network` 与 `Page` 域。
- 使用 `Network.eventSourceMessageReceived` 实时记录事件名、事件 ID、数据和接收顺序。
- 对所有 `text/event-stream` 响应启用 `Network.streamResourceContent`，将 CDP 原始分块按 SSE 协议解析；这覆盖 POST 的 `fetch + text/event-stream` Agent 接口。
- 原始分块捕获不可用时，原生 EventSource 回退使用 `Network.eventSourceMessageReceived`，避免同一连接重复记录事件。
- 使用 `requestWillBeSent`、`responseReceived`、`loadingFinished`、`loadingFailed` 维护连接元信息和状态。
- 连接列表、虚拟化事件时间线、按消息打开的右侧 JSON 预览、原始内容、搜索、事件名过滤、复制、清空和 NDJSON 导出。
- JSON 根对象默认展开，嵌套的 `data` 对象、直接根对象或数组可按需点击展开；空对象显示为 `{}`，关闭按钮与 `Esc` 收起预览区。
- 预览区提供“默认展开全部”开关；启用后对象树中的全部属性默认递归展开。
- DevTools 面板通过长连接 `Port` 与 Service Worker 通信；每 20 秒发送心跳，断线后自动重新连接并重发尚未送达的捕获命令。
- 默认 URL 参数脱敏，以及每连接 `10,000` 条事件、`20 MB` 总数据、`256 KB` 单事件的内存上限。
- 无依赖本地 SSE 演示服务，覆盖原生 EventSource、POST fetch SSE、普通事件、自定义事件、无效 JSON、多行 `data` 和 100 条高频事件。

## 本地运行

在 `app` 目录执行：

```powershell
npm test
npm run demo
```

演示页面地址为 `http://localhost:4173`。在扩展管理页启用开发者模式后，选择 `app/extension` 作为已解压扩展程序；打开演示页 DevTools 的 `SSE Inspector` 面板并开始捕获，再触发页面中的 SSE 流。

## 已验证

- 2026-08-17：`npm test` 通过 6 项核心测试，覆盖 URL 脱敏、JSON 分类、`data` 对象预览、跨分块 SSE 解析、事件环形缓冲和单事件截断。
- 2026-08-17：本地 `/sse?count=8` 端点返回普通事件、自定义事件、无效 JSON 和多行数据。
- 2026-08-17：本地 `/sse?count=100` 端点确认返回 100 条带 ID 的事件。
- 2026-08-17：本地演示消息调整为 `code/data/errCode/msg/success` 对象，用于验证可折叠 `data` 预览。
- 2026-08-17：修复 Service Worker 生命周期导致的已断开 Port 错误，开始、停止与清空命令支持断线后重发。
- 2026-08-17：接入 CDP 原始响应分块捕获和 SSE 解析器，新增 POST fetch SSE 演示接口。

## 待人工验证

- 在 Chrome 与 Edge 中加载扩展，确认 `debugger` 权限提示和 DevTools 面板正常出现。
- 同时打开 Elements、Network、Console 与 SSE Inspector，确认调试器附加不会冲突。
- 通过演示页确认 `Network.eventSourceMessageReceived` 的事件名、ID、数据和顺序与页面一致。
- 刷新页面、关闭标签页和停止捕获，确认调试器释放并且旧事件不进入新页面会话。

## 当前限制

- 会话仅在面板打开期间保存在内存，面板关闭后停止捕获并释放数据。
- 请求头未展示；URL 查询参数会按规则掩码。字段级负载脱敏与持久化是后续工作。
- 扩展文件更新后，浏览器不会自动替换已运行的 Service Worker；需要在扩展管理页重新加载扩展，并重新打开 DevTools 面板。
- `Network.streamResourceContent` 属于 CDP 实验性能力，必须在目标 Edge/Chrome 版本实测；原生 EventSource 在该能力不可用时会使用浏览器事件回退，fetch SSE 则会显示连接但无法解析事件。

## Edge 发布产物

- 发布包：`app/release/SSE-Inspector-0.1.0-edge.zip`。ZIP 根目录直接包含 `manifest.json`、面板、Service Worker、解析器和图标。
- 重新打包命令：在 `app` 目录执行 `npm run package:edge`；该命令会重新生成图标并按 Manifest 版本号命名 ZIP。
- 商店材料：`app/store/edge` 包含中文商店文案、隐私政策草稿、认证测试说明和发布清单；`app/store/edge/assets/edge-store-icon-300.png` 可作为 Partner Center 商店图标。
- 提交前仍必须提供真实的公开隐私政策 URL、支持联系方式、无登录 HTTPS SSE 演示页面和运行中的扩展截图。

下一阶段按 [[SSE Inspector 实施计划]] 验证 fetch SSE 的 CDP 分块能力，再决定是否引入页面注入兜底。
