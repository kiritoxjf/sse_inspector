# SSE Inspector 隐私政策

生效日期：2026-08-17

## 概述

SSE Inspector 是一个 Microsoft Edge DevTools 扩展，用于在用户主动开始捕获后，显示当前检查标签页中的 Server-Sent Events（SSE）响应。扩展的设计原则是本地处理、最小权限和不上传捕获内容。

## 处理的数据

当用户在 SSE Inspector 面板点击“开始捕获”时，扩展仅处理当前 DevTools 所属标签页的以下信息：

- SSE 请求的 URL。URL 中名称为 `token`、`api_key`、`authorization`、`cookie`、`password` 等的查询参数会被掩码。
- SSE 响应中的事件名称、事件 ID、接收时间和 `data` 内容。
- 为展示目的从 `data` 内容解析出的 JSON 对象。

扩展不读取或保存 Cookie 值、认证请求头、表单字段或页面 DOM 内容。

## 使用、存储与共享

捕获内容仅用于当前 DevTools 面板内的事件展示、JSON 预览、搜索、复制和用户主动发起的本地导出。数据默认只保存在浏览器内存中；停止捕获或关闭面板后，扩展释放该会话数据。

SSE Inspector 不将捕获内容、使用分析、个人信息或标识符发送到开发者服务器、广告平台或任何第三方。扩展不使用远程代码，也不提供云端同步或团队共享功能。

## 用户控制

用户可选择何时开始或停止捕获，可清空当前会话，并可决定是否将当前事件导出为本地文件。扩展不会在用户未开始捕获时监听标签页网络流量。

## 权限说明

扩展使用 `debugger` 权限，以便在用户明确开始捕获后通过 Chromium DevTools Protocol 接收当前检查标签页的 SSE 网络事件。该权限不用于修改请求、页面内容、浏览器设置或其他标签页。

## 政策更新与联系

政策如有更新，将在发布页面和此政策页面更新生效日期。有关隐私问题，请联系：[待填写：发布方隐私联系邮箱或支持页面 URL]。部署 Render 演示服务后，可将同内容的 `https://<service>.onrender.com/privacy.html` 作为 Partner Center 的隐私政策 URL。
