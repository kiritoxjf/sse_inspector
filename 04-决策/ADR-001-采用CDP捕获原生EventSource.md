# ADR-001：采用 CDP 捕获原生 EventSource

## 状态

拟采纳，P0 技术验证通过后生效。

## 背景

SSE Inspector 需要实时展示浏览器页面中原生 `EventSource` 接收到的消息。此类连接通常长期不结束，且每条 SSE 消息可能与网络分块不一致。方案必须尽量不改动目标页面代码，并能获得事件名、事件 ID、数据和时间顺序。

## 决策

对 Chrome 和 Edge 的原生 EventSource，使用 `chrome.debugger` 附加当前检查标签页，启用 CDP `Network` 域，并消费 `Network.eventSourceMessageReceived` 事件。

该事件直接提供 `requestId`、`timestamp`、`eventName`、`eventId` 和 `data`。扩展仍监听响应和加载生命周期事件，以构建连接元信息和最终状态。

## 备选方案

| 方案 | 结论 | 原因 |
| --- | --- | --- |
| `chrome.devtools.network.onRequestFinished` 与 HAR | 不采用。 | 长连接不结束时无法实时获得完整响应，且不适合连续消息展示。 |
| 主世界包装 `window.EventSource` | 不作为首选。 | 会侵入页面运行时，可能遗漏注入前连接、Worker 场景和未注册的自定义事件。 |
| CDP `Network.eventSourceMessageReceived` | 拟采用。 | 浏览器已按 SSE 语义解析消息，实时且不需替换页面 API。 |
| 抓包代理或本地代理服务 | 不采用。 | 安装、HTTPS 证书、隐私和跨平台成本超过浏览器调试工具的需求。 |

## 后果

### 正向影响

- 获取的是浏览器解析后的 EventSource 消息，而不是不可靠的网络分块。
- 可关联请求 URL、响应状态、失败原因和接收时间。
- 无需向被检查页面注入和维护原生 API 替换逻辑。

### 代价与限制

- 必须申请 `debugger` 权限，并处理用户对调试权限的感知。
- 仅覆盖 Chromium 浏览器，需要为 Firefox 单独设计采集层。
- 只解决原生 EventSource；fetch SSE 需要独立方案。
- 需要通过 P0 验证与 Chrome DevTools 的附加共存、版本兼容和断连行为。

## 验证与回退

若 P0 证明 CDP 不稳定或与正常 DevTools 使用冲突，保留数据模型和展示层不变，将原生 EventSource 采集层替换为主世界包装方案。该回退只影响采集模块，不能改变导出格式和产品交互。

关联文档：[[SSE Inspector 采集架构]]、[[SSE Inspector 实施计划]]、[[SSE Inspector 测试与验收]]。

## 更新记录

- 2026-08-17：创建决策记录，明确以 P0 验证作为采用门槛。
