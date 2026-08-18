import {
  StreamSessionStore,
  connectionMetadata,
  redactUrl
} from "./store.js";
import { SseParser } from "./sse-parser.js";

const sessionsByTab = new Map();
const portState = new Map();

function getSession(tabId) {
  let session = sessionsByTab.get(tabId);
  if (!session) {
    session = {
      tabId,
      attached: false,
      captureState: "idle",
      lastError: undefined,
      store: new StreamSessionStore(),
      requests: new Map(),
      rawStreams: new Map(),
      ports: new Set()
    };
    sessionsByTab.set(tabId, session);
  }
  return session;
}

function post(port, message) {
  try {
    port.postMessage(message);
  } catch {
    // A panel may close between membership checks and event delivery.
  }
}

function broadcast(session, message) {
  for (const port of session.ports) {
    post(port, message);
  }
}

function publishState(session) {
  broadcast(session, {
    type: "capture-state",
    state: session.captureState,
    error: session.lastError
  });
}

function publishSnapshot(session, port) {
  post(port, {
    type: "snapshot",
    state: session.captureState,
    error: session.lastError,
    connections: session.store.snapshot()
  });
}

function getRequestMetadata(session, requestId) {
  return session.requests.get(requestId) ?? {
    url: "",
    method: "GET"
  };
}

function responseIsSse(params) {
  const response = params.response ?? {};
  const contentType = Object.entries(response.headers ?? {}).find(
    ([key]) => key.toLowerCase() === "content-type"
  )?.[1];

  return (
    params.type === "EventSource" ||
    response.mimeType === "text/event-stream" ||
    String(contentType ?? "").toLowerCase().includes("text/event-stream")
  );
}

async function startCapture(tabId) {
  const session = getSession(tabId);
  if (session.attached || session.captureState === "attaching") {
    return;
  }

  session.captureState = "attaching";
  session.lastError = undefined;
  publishState(session);

  try {
    await chrome.debugger.attach({ tabId }, "1.3");
    session.attached = true;
    await chrome.debugger.sendCommand({ tabId }, "Network.enable");
    await chrome.debugger.sendCommand({ tabId }, "Page.enable");
    session.captureState = "capturing";
  } catch (error) {
    session.attached = false;
    session.captureState = "error";
    session.lastError = error instanceof Error ? error.message : String(error);
  }

  publishState(session);
}

async function stopCapture(tabId) {
  const session = sessionsByTab.get(tabId);
  if (!session) {
    return;
  }

  if (session.attached) {
    try {
      await chrome.debugger.detach({ tabId });
    } catch {
      // The browser can detach first when the inspected target closes.
    }
  }

  session.attached = false;
  session.captureState = "stopped";
  publishState(session);
}

function updateConnection(session, requestId, patch) {
  const request = getRequestMetadata(session, requestId);
  const connection = session.store.upsertConnection({
    id: requestId,
    requestId,
    url: request.url,
    method: request.method,
    ...patch
  });
  broadcast(session, {
    type: "connection-update",
    connection: connectionMetadata(connection)
  });
  return connection;
}

function decodeBase64(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function publishSseEvent(session, requestId, source, payload) {
  const connection = updateConnection(session, requestId, {
    source,
    status: "open"
  });
  const event = session.store.appendEvent(connection.id, payload);
  broadcast(session, {
    type: "event",
    connection: connectionMetadata(connection),
    event
  });
}

function consumeStreamData(session, requestId, encodedData) {
  const stream = session.rawStreams.get(requestId);
  if (!stream || !stream.enabled || !encodedData) {
    return;
  }

  try {
    const chunk = stream.decoder.decode(decodeBase64(encodedData), { stream: true });
    stream.parser.push(chunk);
  } catch (error) {
    stream.decodeError = error instanceof Error ? error.message : String(error);
  }
}

function finishRawStream(session, requestId) {
  const stream = session.rawStreams.get(requestId);
  if (!stream) {
    return;
  }

  if (!stream.enabled) {
    stream.finished = true;
    return;
  }

  const tail = stream.decoder.decode();
  if (tail) {
    stream.parser.push(tail);
  }
  stream.parser.finish();
  session.rawStreams.delete(requestId);
}

async function enableRawStream(session, requestId, source) {
  const stream = {
    decoder: new TextDecoder("utf-8"),
    enabled: false,
    finished: false,
    nativeEvents: [],
    source,
    parser: new SseParser((payload) => {
      publishSseEvent(session, requestId, source, payload);
    })
  };
  session.rawStreams.set(requestId, stream);

  try {
    const result = await chrome.debugger.sendCommand(
      { tabId: session.tabId },
      "Network.streamResourceContent",
      { requestId }
    );
    if (session.rawStreams.get(requestId) !== stream) {
      return;
    }

    stream.enabled = true;
    consumeStreamData(session, requestId, result.bufferedData);
    stream.nativeEvents = [];
    if (stream.finished) {
      finishRawStream(session, requestId);
    }
  } catch {
    if (session.rawStreams.get(requestId) !== stream) {
      return;
    }

    session.rawStreams.delete(requestId);
    for (const payload of stream.nativeEvents) {
      publishSseEvent(session, requestId, "event-source", payload);
    }
  }
}

chrome.debugger.onEvent.addListener((source, method, params) => {
  const tabId = source.tabId;
  if (typeof tabId !== "number") {
    return;
  }

  const session = sessionsByTab.get(tabId);
  if (!session || !session.attached) {
    return;
  }

  if (method === "Network.requestWillBeSent") {
    session.requests.set(params.requestId, {
      url: redactUrl(params.request.url),
      method: params.request.method
    });
    return;
  }

  if (method === "Network.responseReceived" && responseIsSse(params)) {
    const source = params.type === "EventSource" ? "event-source" : "fetch-sse";
    updateConnection(session, params.requestId, {
      source,
      status: "open"
    });
    void enableRawStream(session, params.requestId, source);
    return;
  }

  if (method === "Network.eventSourceMessageReceived") {
    const stream = session.rawStreams.get(params.requestId);
    const payload = {
      eventName: params.eventName,
      eventId: params.eventId,
      rawData: params.data
    };
    if (stream) {
      stream.nativeEvents.push(payload);
    } else {
      publishSseEvent(session, params.requestId, "event-source", payload);
    }
    return;
  }

  if (method === "Network.dataReceived") {
    consumeStreamData(session, params.requestId, params.data);
    return;
  }

  if (method === "Network.loadingFinished") {
    finishRawStream(session, params.requestId);
    const connection = session.store.connections.get(params.requestId);
    if (connection) {
      updateConnection(session, params.requestId, {
        status: "closed",
        endedAt: new Date().toISOString()
      });
    }
    return;
  }

  if (method === "Network.loadingFailed") {
    finishRawStream(session, params.requestId);
    const connection = session.store.connections.get(params.requestId);
    if (connection) {
      updateConnection(session, params.requestId, {
        status: "failed",
        error: params.errorText,
        endedAt: new Date().toISOString()
      });
    }
    return;
  }

  if (method === "Page.frameNavigated" && !params.frame.parentId) {
    session.store.clear();
    session.requests.clear();
    session.rawStreams.clear();
    broadcast(session, { type: "session-cleared", reason: "navigation" });
  }
});

chrome.debugger.onDetach.addListener((source, reason) => {
  const tabId = source.tabId;
  if (typeof tabId !== "number") {
    return;
  }

  const session = sessionsByTab.get(tabId);
  if (!session) {
    return;
  }

  session.attached = false;
  session.captureState = "stopped";
  session.lastError = reason === "target_closed" ? "Inspected target closed." : undefined;
  publishState(session);
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "sse-inspector-panel") {
    return;
  }

  port.onMessage.addListener((message) => {
    if (message.type === "connect" && Number.isInteger(message.tabId)) {
      const previous = portState.get(port);
      if (previous) {
        previous.ports.delete(port);
      }

      const session = getSession(message.tabId);
      session.ports.add(port);
      portState.set(port, session);
      publishSnapshot(session, port);
      return;
    }

    const session = portState.get(port);
    if (!session) {
      return;
    }

    if (message.type === "start") {
      void startCapture(session.tabId);
    } else if (message.type === "stop") {
      void stopCapture(session.tabId);
    } else if (message.type === "clear") {
      session.store.clear();
      session.requests.clear();
      broadcast(session, { type: "session-cleared", reason: "manual" });
    } else if (message.type === "snapshot") {
      publishSnapshot(session, port);
    } else if (message.type === "ping") {
      // A message keeps the Manifest V3 worker alive while the panel is open.
    }
  });

  port.onDisconnect.addListener(() => {
    const session = portState.get(port);
    if (!session) {
      return;
    }

    portState.delete(port);
    session.ports.delete(port);
    if (session.ports.size === 0) {
      void stopCapture(session.tabId);
      sessionsByTab.delete(session.tabId);
    }
  });
});
