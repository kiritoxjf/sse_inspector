# SSE Inspector 原型

这是无需构建步骤的 Chromium Manifest V3 扩展原型。它使用 CDP 原始响应分块捕获 `text/event-stream`，覆盖原生 `EventSource` 与 `fetch + text/event-stream` 的 POST 流式接口。

## 本地运行

1. 在本目录执行 `npm test`。
2. 执行 `npm run demo`，浏览器打开 `http://localhost:4173`。
3. 打开 Chrome 或 Edge 的扩展管理页，启用开发者模式，选择“加载已解压的扩展程序”，并选择 `extension` 目录。
4. 打开演示页的 DevTools，选择 `SSE Inspector` 面板，点击“开始捕获”，再在演示页启动 SSE 流。

## Edge 打包

执行 `npm run package:edge` 会重新生成图标，并在 `release` 目录输出可上传至 Microsoft Edge Add-ons 的 ZIP 包。商店文案、隐私政策、认证测试说明和发布清单位于 `store/edge`，不包含在扩展 ZIP 中。

## 公网演示

Render 部署配置位于项目根目录的 `render.yaml`。部署步骤与 Partner Center 字段映射见 `store/edge/PUBLIC_DEMO_DEPLOYMENT.md`。

## 目录

```text
extension/       Manifest V3 扩展、Service Worker 与 DevTools 面板
demo/            无依赖本地 SSE 服务与浏览器演示页
test/            Node 内置测试运行器的核心逻辑测试
```

演示页包含原生 EventSource 和 Fetch SSE 两种触发入口。扩展不会上传捕获内容。面板关闭或停止捕获时，Service Worker 解除对标签页的调试器附加并释放内存会话。
