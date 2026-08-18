# SSE Inspector 数据模型与格式化

## 统一数据模型

无论来源是原生 EventSource 还是 fetch SSE，界面都消费同一个事件模型。采集层负责保留来源差异，展示层不应依赖 CDP 的原始字段。

```ts
type StreamConnection = {
  id: string;
  tabId: number;
  requestId?: string;
  source: "event-source" | "fetch-sse" | "unknown";
  url: string;
  method?: string;
  status: "connecting" | "open" | "closed" | "failed" | "truncated";
  startedAt: string;
  endedAt?: string;
  eventCount: number;
  capturedBytes: number;
  truncated: boolean;
};

type StreamEvent = {
  connectionId: string;
  sequence: number;
  receivedAt: string;
  eventName: string;
  eventId?: string;
  rawData: string;
  byteLength: number;
  parseStatus: "text" | "json" | "invalid-json" | "truncated";
  parsedData?: unknown;
  adapter?: { id: string; version: string; result: unknown };
};
```

导出记录以该模型为基础。`requestId` 仅用于浏览器会话内关联，不能作为跨重载或跨浏览器的稳定 ID。

## SSE 解析规则

CDP 已解析的原生 EventSource 消息直接转换为 `StreamEvent`。对于 fetch SSE 原始分块，解析器必须遵守以下规则：

1. 使用流式 `TextDecoder`，正确处理 UTF-8 字符被拆在两个网络分块中的情况。
2. 接受 `LF`、`CRLF` 和 `CR` 换行；空行表示一条事件结束。
3. 忽略以 `:` 开头的注释行。
4. 识别 `event`、`data`、`id` 和 `retry` 字段；未知字段保留为诊断信息但不影响解析。
5. 多个 `data` 行按换行连接；未指定 `event` 时事件名为 `message`。
6. 连接结束时只派发已经由空行完整结束的事件，半条数据保留为未完成诊断，不伪造成完整事件。

网络分块不是 SSE 事件边界，禁止把单个 TCP 或 HTTP 分块直接当成一条消息。

## 内容格式化

按以下顺序处理 `rawData`：

1. 保留原始文本，不进行破坏性替换。
2. 尝试使用 `JSON.parse` 解析完整文本。
3. 成功时记录 `parsedData`，提供缩进 JSON 与可折叠树；失败时标记为 `text` 或 `invalid-json`。
4. 运行已启用的协议适配器，结果作为独立派生字段保存。

格式化器不得使用 `eval`、HTML 注入或不受限的 Markdown/模板渲染。字符串内容以纯文本显示；树形 JSON 的对象深度和字符串长度应受限，避免异常负载导致界面卡顿。

## 协议适配器

适配器接受标准化事件，输出可选的语义字段。它不能修改 `rawData`，也不能丢弃未知事件。

```ts
type StreamAdapter = {
  id: string;
  version: string;
  matches(event: StreamEvent): boolean;
  parse(event: StreamEvent): unknown | undefined;
};
```

首批不内置依赖于厂商版本的强假设。新增适配器前，应为其事件样本、版本范围和回退行为建立测试夹具。

## 存储、容量与脱敏

- 默认每条连接最多保留 `10,000` 条事件或 `20 MB` 已捕获数据，以先达到者为准。
- 单条事件超过 `256 KB` 时，仅保存固定长度前缀、大小和截断标识。
- 环形缓冲区淘汰最早事件，但连接元信息保留 `droppedEventCount`，使用户知道记录不完整。
- 设置持久化到 `chrome.storage`；捕获数据仅在用户启用“会话保留”后写入 IndexedDB。
- 通过字段名和 URL 参数名掩码 `authorization`、`cookie`、`token`、`api_key`、`password` 等常见敏感值。导出沿用当前脱敏设置。

## 导出格式

NDJSON 每行对应一个 `StreamEvent`，首行可选写入会话元数据。导出文件必须包含格式版本和脱敏状态，例如：

```json
{"kind":"sse-inspector-meta","version":1,"redacted":true}
{"kind":"stream-event","connectionId":"c_01","sequence":1,"eventName":"message","rawData":"{\"delta\":\"Hi\"}"}
```

禁止把未选择的其他连接、Cookie 值或扩展内部调试信息混入导出文件。

关联采集方案见 [[SSE Inspector 采集架构]]，展示规则见 [[SSE Inspector 交互与数据展示]]。
