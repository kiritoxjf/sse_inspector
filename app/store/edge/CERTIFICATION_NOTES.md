# Edge 认证测试说明

将以下内容粘贴到 Partner Center 的 **Notes for certification**，并在提交前替换公网演示地址。

## Partner Center 字段

### Single purpose description

```text
SSE Inspector provides a DevTools panel for developers to inspect and format Server-Sent Events (SSE) responses from the currently inspected tab. After the user explicitly starts capture, it displays connection metadata and parses SSE data into a searchable JSON event timeline.
```

### Permission justification: debugger

```text
The debugger permission is required to attach the Chrome DevTools Protocol to the currently inspected tab after the user clicks "Start capture". SSE Inspector uses the Network domain to receive text/event-stream response metadata, raw response chunks, and native EventSource messages so it can parse and preview SSE events in its DevTools panel. It does not modify, block, replay, or send requests, access other tabs, or transmit captured data to any server. Captured data is kept in local memory and is released when capture stops or the panel closes.
```

### Remote code

```text
No. The extension does not load or execute remote code. All JavaScript, CSS, and parsing logic are bundled in the extension package.
```

```text
SSE Inspector is a DevTools-only extension for inspecting SSE responses from the currently inspected tab. It has no toolbar popup and does not require a test account, password, API key, or external service credential.

Test URL: [REPLACE WITH A PUBLIC HTTPS SSE DEMO URL]

Test steps:
1. Open the Test URL in Microsoft Edge.
2. Open DevTools (F12) and select the "SSE Inspector" panel.
3. Click "Start capture". The debugger permission is used only after this explicit action and only for the inspected tab.
4. On the demo page, trigger the native EventSource stream or the POST Fetch SSE stream.
5. Verify that a connection appears in the left pane and parsed events appear in the timeline.
6. Click an event to open its JSON preview. Nested objects can be expanded; "Default expand all" expands all object fields.
7. Click "Stop" or close DevTools. The extension detaches from the tab and releases the in-memory session.

Dependency: Microsoft Edge with DevTools and the public HTTPS Test URL above. The extension does not modify, block, replay, or send page requests. Captured data remains local and is not transmitted to a server.
```

认证人员无法访问 `localhost`。必须部署一个公开、无需登录、稳定返回 SSE 的 HTTPS 演示页面后才可提交。
