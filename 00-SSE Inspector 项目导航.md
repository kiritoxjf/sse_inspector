# SSE Inspector 项目导航

## 项目定位

SSE Inspector 是一个 Chromium DevTools 扩展，用于实时捕获、格式化和检索 Agent 开发中的 SSE 响应。它以独立 DevTools 面板呈现连接、事件和结构化数据，不修改 Chrome 内置 Network 请求详情页。

项目默认不上传任何请求或响应数据。所有会话数据仅保存在当前浏览器本地，直到用户清空或超过容量上限。

## 阅读入口

| 文档 | 说明 | 状态 |
| --- | --- | --- |
| [[SSE Inspector 产品定义]] | 用户问题、范围、目标用户和非目标。 | 已建立 |
| [[SSE Inspector 交互与数据展示]] | DevTools 面板的信息架构、交互和格式化规则。 | 已建立 |
| [[SSE Inspector 采集架构]] | 扩展架构、CDP 事件、捕获范围和权限。 | 已建立 |
| [[SSE Inspector 数据模型与格式化]] | 统一事件模型、SSE 解析、存储和导出。 | 已建立 |
| [[SSE Inspector 实施计划]] | 验证顺序、里程碑和交付物。 | 已建立 |
| [[SSE Inspector 测试与验收]] | 测试策略、验收标准和风险验证。 | 已建立 |
| [[SSE Inspector 开发记录]] | 当前实现、运行方式、已验证项和遗留验证。 | P1 原型已实现 |
| [[ADR-001-采用CDP捕获原生EventSource]] | 原生 EventSource 捕获方案的决策记录。 | 拟采纳 |

## 文档结构

```text
SSE Inspector/
  00-SSE Inspector 项目导航.md
  01-产品/
    SSE Inspector 产品定义.md
    SSE Inspector 交互与数据展示.md
  02-架构/
    SSE Inspector 采集架构.md
    SSE Inspector 数据模型与格式化.md
  03-交付/
    SSE Inspector 实施计划.md
    SSE Inspector 测试与验收.md
    SSE Inspector 开发记录.md
  04-决策/
    ADR-001-采用CDP捕获原生EventSource.md
  app/                              # 可加载的扩展原型、演示服务和测试
```

## 当前结论

1. 首个可用版本面向 Chrome 和 Edge，并作为 DevTools 面板交付。
2. 原生 `EventSource` 使用 Chrome DevTools Protocol 的 `Network.eventSourceMessageReceived` 实时捕获。
3. Agent 接口常见的 `fetch + text/event-stream` 与原生 `EventSource` 是两类实现，必须单独验证和支持。
4. 通用 SSE 解析和 JSON 格式化优先于厂商协议适配；OpenAI、Vercel AI SDK 等语义化展示后置。
5. 默认采用按连接限制条数和字节数的环形缓冲区，防止长连接持续占用内存。

## 更新记录

- 2026-08-17：建立 SSE Inspector 项目文档结构与首批方案文档。
- 2026-08-17：迁入 [[00-DEV IDEA 导航|DEV IDEA]] 的 `02-进行中`，作为独立开发项目管理。
- 2026-08-17：实现原生 EventSource 的 Manifest V3 扩展原型和本地 SSE 验证服务。
