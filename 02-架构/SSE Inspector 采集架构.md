# SSE Inspector 采集架构

## 架构结论

首版采用 Chromium 扩展的 DevTools 面板加 `chrome.debugger`，通过 Chrome DevTools Protocol (CDP) 观察当前标签页的网络事件。原生 EventSource 使用 `Network.eventSourceMessageReceived` 获取浏览器已解析的 SSE 消息。

```text
DevTools 页面
    -> SSE Inspector 面板
        -> Runtime Port
            -> Manifest V3 Service Worker
                -> chrome.debugger.attach(tabId)
                    -> CDP Network 域
                        -> 当前被检查的标签页
```

面板通过 `chrome.devtools.inspectedWindow.tabId` 传递目标标签页 ID。Service Worker 负责调试器连接、事件转发、连接状态和缓冲区生命周期；面板只负责展示与用户操作。

## 原生 EventSource 事件流

| CDP 事件 | 用途 |
| --- | --- |
| `Network.requestWillBeSent` | 建立请求元信息，包括 URL、请求方法和发起方。 |
| `Network.responseReceived` | 读取响应状态、MIME 类型和响应头，识别 `text/event-stream`。 |
| `Network.eventSourceMessageReceived` | 实时接收事件名、事件 ID、数据和时间戳。 |
| `Network.loadingFinished` | 标记正常结束。 |
| `Network.loadingFailed` | 标记连接失败、取消或网络错误。 |

`Network.eventSourceMessageReceived` 已提供 `eventName`、`eventId` 和 `data`，因此原生 EventSource 首版不应自行从网络字节流重新切分消息。决策依据详见 [[ADR-001-采用CDP捕获原生EventSource]]。

## fetch 流式 SSE 的边界

`fetch` 返回 `text/event-stream` 的接口常用于 Agent 对话，因为它支持 POST、认证头和请求体。它不等同于原生 `EventSource`，不能承诺会发出 `Network.eventSourceMessageReceived`。

支持路径按优先级如下：

1. 验证 CDP 的 `Network.streamResourceContent` 能否对目标 Chrome 版本实时提供响应分块；获取到分块后按 SSE 规范解析。
2. 若 CDP 路径不满足兼容性要求，使用主世界注入脚本包装 `fetch`，对克隆响应体进行只读解析。
3. 注入方案必须在 `document_start` 执行，及时消费克隆流、设置字节上限，并只将结构化消息经 `window.postMessage` 传给内容脚本。

页面注入是 fetch 场景的兜底，不作为原生 EventSource 的首选方案：它可能遗漏注入前创建的连接、Web Worker 内的请求和未被包装的客户端实现。

## 扩展边界与权限

| 项目 | 首版处理 |
| --- | --- |
| 浏览器 | Chrome 与 Edge，基于 Manifest V3。 |
| DevTools 集成 | 通过 `devtools_page` 创建独立面板，不能向 Chrome 原生 Network 请求详情注入响应标签。 |
| 调试权限 | 申请 `debugger`，仅在用户开始捕获后附加到当前检查标签页。 |
| 本地保存 | 使用 `storage` 保存用户设置；会话大数据由面板内存或 IndexedDB 管理。 |
| 页面脚本 | 仅在实现 fetch 兜底后申请 `scripting` 与对应的可选站点访问权限。 |
| 后端通信 | 首版不需要任何后端、遥测或远程配置服务。 |

`debugger` 权限提示较敏感。产品界面应解释附加范围、显示当前附加标签页，并在停止捕获、面板关闭或标签页关闭时主动 `detach`。

## 会话与生命周期

1. 用户打开 DevTools 的 SSE Inspector 面板。
2. 用户点击开始捕获，Service Worker 对当前 `tabId` 附加 CDP，并启用 `Network` 域。
3. 收到响应后建立连接记录；收到消息后追加标准化事件。
4. 页面导航、调试器断连、标签关闭或用户停止捕获时结束会话并释放内存。
5. 面板刷新或 Service Worker 被挂起时，从内存或 IndexedDB 恢复尚未结束的可展示记录；无法恢复的数据要明确标记，而不是伪造连续性。

## 安全与性能约束

- 只捕获用户显式选择的标签页，不做全局后台监听。
- 原始事件不写入扩展日志和分析服务。
- 每个连接设置最大事件条数、最大字节数和最大单事件大小；超出后继续记录元数据并标记截断。
- 服务端发出的负载仅作为文本或 JSON 数据显示，不执行其中的 HTML、JavaScript 或指令。
- 默认掩码认证相关请求头和 URL 查询参数，不采集 Cookie 值。

## 待验证事项

- `chrome.debugger` 与用户同时打开 Chrome DevTools 时是否存在附加冲突。
- `Network.eventSourceMessageReceived` 在目标 Chrome、Edge 版本中的稳定性。
- `Network.streamResourceContent` 对 fetch SSE 的数据时序、压缩响应和长连接兼容性。
- Service Worker 挂起、面板关闭和页面导航时的会话数据保留策略。
