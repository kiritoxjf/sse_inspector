const ROW_HEIGHT = 34;
const OVERSCAN = 8;
const maxTreeDepth = 8;
const maxTreeStringLength = 20_000;

const elements = {
  start: document.querySelector("#start-capture"),
  stop: document.querySelector("#stop-capture"),
  clear: document.querySelector("#clear-session"),
  export: document.querySelector("#export-events"),
  copy: document.querySelector("#copy-event"),
  state: document.querySelector("#capture-state"),
  textFilter: document.querySelector("#text-filter"),
  eventFilter: document.querySelector("#event-filter"),
  connectionList: document.querySelector("#connection-list"),
  connectionCount: document.querySelector("#connection-count"),
  eventSummary: document.querySelector("#event-summary"),
  viewport: document.querySelector("#events-viewport"),
  spacer: document.querySelector("#events-spacer"),
  rows: document.querySelector("#events-rows"),
  workspace: document.querySelector(".workspace"),
  detailPane: document.querySelector("#detail-pane"),
  eventMeta: document.querySelector("#event-meta"),
  detailStatus: document.querySelector("#detail-status"),
  expandAll: document.querySelector("#expand-all"),
  closePreview: document.querySelector("#close-preview"),
  formattedTab: document.querySelector("#formatted-tab"),
  rawTab: document.querySelector("#raw-tab"),
  formattedContent: document.querySelector("#formatted-content"),
  rawContent: document.querySelector("#raw-content")
};

const state = {
  captureState: "idle",
  error: undefined,
  backgroundConnected: false,
  backgroundError: undefined,
  connections: [],
  selectedConnectionId: undefined,
  selectedEventSequence: undefined,
  textFilter: "",
  eventFilter: "",
  detailMode: "formatted",
  expandAll: false,
  renderQueued: false
};

let port;
let reconnectTimer;
const pendingMessages = [];

function queueRender() {
  if (state.renderQueued) {
    return;
  }
  state.renderQueued = true;
  requestAnimationFrame(() => {
    state.renderQueued = false;
    render();
  });
}

function scheduleReconnect() {
  if (reconnectTimer) {
    return;
  }

  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = undefined;
    connectToBackground();
  }, 500);
}

function handlePortDisconnect(disconnectedPort, reason) {
  if (port !== disconnectedPort) {
    return;
  }

  port = undefined;
  state.backgroundConnected = false;
  state.backgroundError = reason || "扩展后台连接已断开，正在重连";
  queueRender();
  scheduleReconnect();
}

function sendToBackground(message, queueOnFailure = true) {
  if (!port || !state.backgroundConnected) {
    if (queueOnFailure) {
      pendingMessages.push(message);
    }
    connectToBackground();
    return false;
  }

  try {
    port.postMessage(message);
    return true;
  } catch (error) {
    if (queueOnFailure) {
      pendingMessages.push(message);
    }
    handlePortDisconnect(port, error instanceof Error ? error.message : String(error));
    return false;
  }
}

function flushPendingMessages() {
  while (pendingMessages.length > 0 && state.backgroundConnected) {
    const message = pendingMessages.shift();
    if (!sendToBackground(message)) {
      return;
    }
  }
}

function connectToBackground() {
  if (port || reconnectTimer) {
    return;
  }

  try {
    const nextPort = chrome.runtime.connect({ name: "sse-inspector-panel" });
    port = nextPort;
    state.backgroundConnected = true;
    state.backgroundError = undefined;
    nextPort.onMessage.addListener(handlePortMessage);
    nextPort.onDisconnect.addListener(() => {
      handlePortDisconnect(nextPort, chrome.runtime.lastError?.message);
    });
    nextPort.postMessage({ type: "connect", tabId: chrome.devtools.inspectedWindow.tabId });
    flushPendingMessages();
  } catch (error) {
    port = undefined;
    state.backgroundConnected = false;
    state.backgroundError = error instanceof Error ? error.message : String(error);
    queueRender();
    scheduleReconnect();
  }
}

function mergeConnection(metadata) {
  const existing = state.connections.find((item) => item.id === metadata.id);
  if (existing) {
    Object.assign(existing, metadata);
    return existing;
  }

  const connection = { ...metadata, events: [] };
  state.connections.push(connection);
  if (!state.selectedConnectionId) {
    state.selectedConnectionId = connection.id;
  }
  return connection;
}

function selectedConnection() {
  return state.connections.find((item) => item.id === state.selectedConnectionId);
}

function filteredConnections() {
  const query = state.textFilter.trim().toLowerCase();
  if (!query) {
    return state.connections;
  }

  return state.connections.filter(
    (connection) =>
      connection.url.toLowerCase().includes(query) ||
      connection.events.some(
        (event) =>
          event.eventName.toLowerCase().includes(query) ||
          event.rawData.toLowerCase().includes(query)
      )
  );
}

function filteredEvents() {
  const connection = selectedConnection();
  if (!connection) {
    return [];
  }

  const text = state.textFilter.trim().toLowerCase();
  const eventName = state.eventFilter.trim().toLowerCase();
  return connection.events.filter((event) => {
    const matchesText =
      !text ||
      event.eventName.toLowerCase().includes(text) ||
      event.eventId?.toLowerCase().includes(text) ||
      event.rawData.toLowerCase().includes(text);
    const matchesEventName = !eventName || event.eventName.toLowerCase().includes(eventName);
    return matchesText && matchesEventName;
  });
}

function selectedEvent() {
  const connection = selectedConnection();
  return connection?.events.find((event) => event.sequence === state.selectedEventSequence);
}

function closePreview() {
  state.selectedEventSequence = undefined;
  queueRender();
}

function renderCaptureState() {
  const labels = {
    idle: "未捕获",
    attaching: "正在附加",
    capturing: "正在捕获",
    stopped: "已停止",
    error: "捕获失败"
  };
  const backgroundState = !state.backgroundConnected;
  elements.state.textContent = backgroundState
    ? state.backgroundError || "正在连接扩展后台"
    : state.error || labels[state.captureState] || "未知状态";
  elements.state.dataset.state = backgroundState ? "attaching" : state.captureState;
  elements.start.disabled = state.captureState === "capturing" || state.captureState === "attaching";
  elements.stop.disabled = state.captureState !== "capturing" && state.captureState !== "attaching";
}

function renderConnections() {
  const visible = filteredConnections();
  elements.connectionCount.textContent = String(visible.length);
  const fragment = document.createDocumentFragment();

  if (visible.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "没有匹配的 SSE 连接";
    fragment.append(empty);
  }

  for (const connection of visible) {
    const item = document.createElement("div");
    item.className = `connection-item${connection.id === state.selectedConnectionId ? " selected" : ""}`;
    item.tabIndex = 0;
    item.setAttribute("role", "button");
    item.title = connection.url;

    const url = document.createElement("div");
    url.className = "connection-url";
    url.textContent = connection.url || "等待响应元数据";

    const meta = document.createElement("div");
    meta.className = "connection-meta";
    const status = document.createElement("span");
    status.className = `status-${connection.status}`;
    status.textContent = connection.truncated
      ? `${connection.status} / 已截断`
      : connection.status;
    const count = document.createElement("span");
    count.textContent = `${connection.eventCount} 条`;
    meta.append(status, count);
    item.append(url, meta);

    const select = () => {
      state.selectedConnectionId = connection.id;
      state.selectedEventSequence = undefined;
      elements.viewport.scrollTop = 0;
      queueRender();
    };
    item.addEventListener("click", select);
    item.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        select();
      }
    });
    fragment.append(item);
  }

  elements.connectionList.replaceChildren(fragment);
}

function renderEvents() {
  const events = filteredEvents();
  const connection = selectedConnection();
  const total = connection?.eventCount ?? 0;
  elements.eventSummary.textContent = connection
    ? `${events.length} / ${total} 条事件`
    : "未选择连接";
  elements.spacer.style.height = `${events.length * ROW_HEIGHT}px`;

  const viewportHeight = elements.viewport.clientHeight;
  const start = Math.max(0, Math.floor(elements.viewport.scrollTop / ROW_HEIGHT) - OVERSCAN);
  const end = Math.min(events.length, Math.ceil((elements.viewport.scrollTop + viewportHeight) / ROW_HEIGHT) + OVERSCAN);
  const fragment = document.createDocumentFragment();

  for (const event of events.slice(start, end)) {
    const row = document.createElement("div");
    row.className = `event-row${event.sequence === state.selectedEventSequence ? " selected" : ""}`;
    row.dataset.parseStatus = event.parseStatus;
    row.tabIndex = 0;
    row.setAttribute("role", "button");

    const values = [
      String(event.sequence),
      new Date(event.receivedAt).toLocaleTimeString(),
      event.eventName,
      event.eventId || "-",
      event.rawData.replaceAll("\n", " ")
    ];
    for (const [index, value] of values.entries()) {
      const cell = document.createElement("span");
      cell.textContent = value;
      if (index >= 3) {
        cell.className = index === 3 ? "event-id" : "event-summary-text";
      }
      row.append(cell);
    }

    const select = () => {
      state.selectedEventSequence = event.sequence;
      queueRender();
    };
    row.addEventListener("click", select);
    row.addEventListener("keydown", (keyEvent) => {
      if (keyEvent.key === "Enter" || keyEvent.key === " ") {
        keyEvent.preventDefault();
        select();
      }
    });
    fragment.append(row);
  }

  elements.rows.style.transform = `translateY(${start * ROW_HEIGHT}px)`;
  elements.rows.replaceChildren(fragment);
}

function jsonValue(value, depth = 0) {
  const valueNode = document.createElement("span");
  if (value && typeof value === "object" && Object.keys(value).length === 0) {
    valueNode.className = "json-empty";
    valueNode.textContent = Array.isArray(value) ? "[]" : "{}";
    return valueNode;
  }
  if (value === null || typeof value === "boolean") {
    valueNode.className = "json-literal";
    valueNode.textContent = String(value);
    return valueNode;
  }
  if (typeof value === "number") {
    valueNode.className = "json-number";
    valueNode.textContent = String(value);
    return valueNode;
  }
  if (typeof value === "string") {
    valueNode.className = "json-string";
    valueNode.textContent = JSON.stringify(
      value.length > maxTreeStringLength ? `${value.slice(0, maxTreeStringLength)}...` : value
    );
    return valueNode;
  }
  if (depth >= maxTreeDepth) {
    valueNode.className = "json-literal";
    valueNode.textContent = "[深度已限制]";
    return valueNode;
  }

  const entries = Array.isArray(value) ? value.entries() : Object.entries(value);
  const details = document.createElement("details");
  details.open = state.expandAll || depth === 0;
  const summary = document.createElement("summary");
  summary.textContent = Array.isArray(value)
    ? `Array(${value.length})`
    : `{ ${Object.keys(value).length} 个字段 }`;
  details.append(summary);

  for (const [key, child] of entries) {
    const line = document.createElement("div");
    const keyNode = document.createElement("span");
    keyNode.className = "json-key";
    keyNode.textContent = `${key}: `;
    line.append(keyNode, jsonValue(child, depth + 1));
    details.append(line);
  }
  return details;
}

function renderDetails() {
  const event = selectedEvent();
  const connection = selectedConnection();
  elements.copy.disabled = !event;
  elements.export.disabled = !connection || connection.events.length === 0;

  if (!event) {
    elements.detailStatus.textContent = "";
    elements.eventMeta.replaceChildren();
    elements.formattedContent.replaceChildren();
    elements.rawContent.textContent = "";
    return;
  }

  elements.detailStatus.textContent = event.parseStatus;
  const metadata = [
    ["事件", event.eventName],
    ["ID", event.eventId || "-"],
    ["接收时间", new Date(event.receivedAt).toLocaleString()],
    ["大小", `${event.byteLength} B`]
  ];
  const metadataFragment = document.createDocumentFragment();
  for (const [key, value] of metadata) {
    const row = document.createElement("div");
    row.className = "event-meta-row";
    const keyNode = document.createElement("span");
    keyNode.className = "event-meta-key";
    keyNode.textContent = key;
    const valueNode = document.createElement("span");
    valueNode.className = "event-meta-value";
    valueNode.textContent = value;
    row.append(keyNode, valueNode);
    metadataFragment.append(row);
  }
  elements.eventMeta.replaceChildren(metadataFragment);

  elements.formattedContent.replaceChildren();
  if (event.parseStatus === "json") {
    const tree = document.createElement("div");
    tree.className = "json-tree";
    tree.append(jsonValue(event.parsedData));
    elements.formattedContent.append(tree);
  } else {
    const text = document.createElement("pre");
    text.className = "raw-content";
    text.textContent = event.rawData;
    elements.formattedContent.append(text);
  }
  elements.rawContent.textContent = event.rawData;
}

function renderDetailMode() {
  const showFormatted = state.detailMode === "formatted";
  elements.formattedTab.setAttribute("aria-selected", String(showFormatted));
  elements.rawTab.setAttribute("aria-selected", String(!showFormatted));
  elements.formattedContent.hidden = !showFormatted;
  elements.rawContent.hidden = showFormatted;
  elements.expandAll.setAttribute("aria-pressed", String(state.expandAll));
}

function renderPreviewLayout() {
  const open = Boolean(selectedEvent());
  elements.workspace.classList.toggle("preview-open", open);
  elements.detailPane.hidden = !open;
}

function render() {
  renderPreviewLayout();
  renderCaptureState();
  renderConnections();
  renderEvents();
  renderDetails();
  renderDetailMode();
  elements.clear.disabled = state.connections.length === 0;
}

function exportEvents() {
  const connection = selectedConnection();
  if (!connection) {
    return;
  }

  const events = filteredEvents();
  const lines = [
    JSON.stringify({
      kind: "sse-inspector-meta",
      version: 1,
      redacted: true,
      connection: { ...connection, events: undefined },
      exportedEventCount: events.length
    }),
    ...events.map((event) => JSON.stringify({ kind: "stream-event", ...event }))
  ];
  const blob = new Blob([lines.join("\n")], { type: "application/x-ndjson" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `sse-inspector-${connection.id}.ndjson`;
  link.click();
  URL.revokeObjectURL(url);
}

elements.start.addEventListener("click", () => sendToBackground({ type: "start" }));
elements.stop.addEventListener("click", () => sendToBackground({ type: "stop" }));
elements.clear.addEventListener("click", () => sendToBackground({ type: "clear" }));
elements.export.addEventListener("click", exportEvents);
elements.copy.addEventListener("click", async () => {
  const event = selectedEvent();
  if (!event) {
    return;
  }
  await navigator.clipboard.writeText(event.rawData);
  elements.detailStatus.textContent = "已复制";
});
elements.textFilter.addEventListener("input", (event) => {
  state.textFilter = event.target.value;
  queueRender();
});
elements.eventFilter.addEventListener("input", (event) => {
  state.eventFilter = event.target.value;
  queueRender();
});
elements.viewport.addEventListener("scroll", queueRender);
elements.closePreview.addEventListener("click", closePreview);
elements.expandAll.addEventListener("click", () => {
  state.expandAll = !state.expandAll;
  queueRender();
});
elements.formattedTab.addEventListener("click", () => {
  state.detailMode = "formatted";
  queueRender();
});
elements.rawTab.addEventListener("click", () => {
  state.detailMode = "raw";
  queueRender();
});

function handlePortMessage(message) {
  if (message.type === "snapshot") {
    state.captureState = message.state;
    state.error = message.error;
    state.connections = message.connections;
    if (!state.connections.some((item) => item.id === state.selectedConnectionId)) {
      state.selectedConnectionId = state.connections[0]?.id;
      state.selectedEventSequence = undefined;
    }
  } else if (message.type === "capture-state") {
    state.captureState = message.state;
    state.error = message.error;
  } else if (message.type === "connection-update") {
    mergeConnection(message.connection);
  } else if (message.type === "event") {
    const connection = mergeConnection(message.connection);
    if (!connection.events.some((event) => event.sequence === message.event.sequence)) {
      connection.events.push(message.event);
    }
  } else if (message.type === "session-cleared") {
    state.connections = [];
    state.selectedConnectionId = undefined;
    state.selectedEventSequence = undefined;
  }
  queueRender();
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && selectedEvent()) {
    closePreview();
  }
});

window.setInterval(() => {
  sendToBackground({ type: "ping" }, false);
}, 20_000);

connectToBackground();
render();
