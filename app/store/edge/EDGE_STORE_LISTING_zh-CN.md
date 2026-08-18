# Microsoft Edge Add-ons 商店条目

以下内容用于 Partner Center 的中文商店条目。提交前请将方括号中的信息替换为真实且可访问的内容。

## 基本信息

| 字段 | 内容 |
| --- | --- |
| 名称 | SSE Inspector |
| 分类 | Developer tools |
| 短描述 | 在 DevTools 中实时捕获、解析和预览 SSE 流式响应。 |
| 网站 | `[待填写：产品网站 URL]` |
| 支持联系方式 | `[待填写：支持邮箱或支持页面 URL]` |
| 隐私政策 URL | `[待填写：已公开托管的 PRIVACY_POLICY.md URL]` |

## 完整描述

SSE Inspector 是面向 Agent、AI 应用和流式 API 开发者的 Microsoft Edge DevTools 扩展。它在当前检查标签页中实时观察 `text/event-stream` 响应，将连续的 SSE 消息转换为可筛选的事件时间线，并为每条消息提供 JSON 对象预览。开发者可以检查事件顺序、事件名称、事件 ID、原始 `data` 内容和嵌套对象字段，无需等待长连接关闭或手动拼接流式文本。

扩展支持浏览器原生 EventSource，以及使用 fetch 返回的 POST SSE 接口。打开 DevTools 的 SSE Inspector 面板后，用户必须显式点击“开始捕获”，扩展才会附加到当前检查标签页。消息数据只保留在本地内存；用户可按需复制、清空或导出当前连接的事件。扩展不会修改、阻断、重放或上传页面请求，也不会读取 Cookie 或认证请求头。

适用场景包括模型 token 增量输出、工具调用事件、Agent 工作流状态、后端长连接调试和通用 SSE 协议排查。JSON 预览默认展开根对象，嵌套 `data` 对象可按需展开，也可以启用“默认展开全部”查看完整属性结构。

## 搜索词

SSE, EventSource, SSE 调试, 流式响应, Agent 开发, DevTools, JSON 预览

## 商店素材

| 素材 | 文件 | 状态 |
| --- | --- | --- |
| 商店图标 | `assets/edge-store-icon-300.png` | 已生成 |
| 功能截图 | `[待填写：实际运行中的扩展截图]` | 必需补充 |
| 小推广图 | `[可选：440 x 280 PNG]` | 可选 |
| 大推广图 | `[可选：1400 x 560 PNG]` | 可选 |

Edge 商店至少需要为每个提交语言提供描述和图标。截图应从真实运行的 SSE Inspector 面板截取，不应使用设计稿或浏览器内置 Network 面板截图。
