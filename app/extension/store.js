export const DEFAULT_LIMITS = Object.freeze({
  maxEvents: 10_000,
  maxBytes: 20 * 1024 * 1024,
  maxEventBytes: 256 * 1024
});

const sensitiveKeys = new Set([
  "api_key",
  "apikey",
  "authorization",
  "cookie",
  "password",
  "token",
  "access_token",
  "refresh_token"
]);

export function utf8ByteLength(value) {
  return new TextEncoder().encode(value).byteLength;
}

export function redactUrl(value) {
  try {
    const url = new URL(value);
    for (const key of url.searchParams.keys()) {
      if (sensitiveKeys.has(key.toLowerCase())) {
        url.searchParams.set(key, "REDACTED");
      }
    }
    url.hash = "";
    return url.toString();
  } catch {
    return value.replace(
      /([?&](?:api_key|apikey|authorization|cookie|password|token|access_token|refresh_token)=)[^&#]*/gi,
      "$1REDACTED"
    );
  }
}

function truncateUtf8(value, maxBytes) {
  let result = "";
  let size = 0;

  for (const character of value) {
    const characterSize = utf8ByteLength(character);
    if (size + characterSize > maxBytes) {
      break;
    }
    result += character;
    size += characterSize;
  }

  return result;
}

export function parseEventData(rawData) {
  const trimmed = rawData.trim();
  if (!trimmed) {
    return { parseStatus: "text" };
  }

  try {
    return { parseStatus: "json", parsedData: JSON.parse(trimmed) };
  } catch {
    const looksLikeJson = /^(?:[\[{\"]|-?\d|true\b|false\b|null\b)/.test(trimmed);
    return { parseStatus: looksLikeJson ? "invalid-json" : "text" };
  }
}

export class StreamSessionStore {
  constructor(limits = {}) {
    this.limits = { ...DEFAULT_LIMITS, ...limits };
    this.connections = new Map();
  }

  clear() {
    this.connections.clear();
  }

  upsertConnection(input) {
    const existing = this.connections.get(input.id);
    if (existing) {
      if (input.url !== undefined) existing.url = redactUrl(input.url);
      if (input.method !== undefined) existing.method = input.method;
      if (input.source !== undefined) existing.source = input.source;
      if (input.status !== undefined) existing.status = input.status;
      if (input.error !== undefined) existing.error = input.error;
      if (input.endedAt !== undefined) existing.endedAt = input.endedAt;
      return existing;
    }

    const connection = {
      id: input.id,
      requestId: input.requestId ?? input.id,
      source: input.source ?? "unknown",
      url: redactUrl(input.url ?? ""),
      method: input.method ?? "GET",
      status: input.status ?? "connecting",
      startedAt: input.startedAt ?? new Date().toISOString(),
      endedAt: input.endedAt,
      error: input.error,
      eventCount: 0,
      capturedBytes: 0,
      retainedBytes: 0,
      droppedEventCount: 0,
      truncated: false,
      nextSequence: 1,
      events: []
    };

    this.connections.set(connection.id, connection);
    return connection;
  }

  appendEvent(connectionId, input) {
    const connection = this.upsertConnection({ id: connectionId });
    const originalData = input.rawData ?? "";
    const byteLength = utf8ByteLength(originalData);
    const wasTruncated = byteLength > this.limits.maxEventBytes;
    const rawData = wasTruncated
      ? truncateUtf8(originalData, this.limits.maxEventBytes)
      : originalData;
    const storedByteLength = utf8ByteLength(rawData);
    const parsed = wasTruncated
      ? { parseStatus: "truncated" }
      : parseEventData(rawData);

    this.makeRoom(connection, storedByteLength);

    const event = {
      connectionId,
      sequence: connection.nextSequence++,
      receivedAt: input.receivedAt ?? new Date().toISOString(),
      eventName: input.eventName || "message",
      eventId: input.eventId || undefined,
      rawData,
      byteLength,
      storedByteLength,
      truncated: wasTruncated,
      ...parsed
    };

    connection.events.push(event);
    connection.eventCount += 1;
    connection.capturedBytes += byteLength;
    connection.retainedBytes += storedByteLength;
    connection.truncated ||= wasTruncated;

    return event;
  }

  makeRoom(connection, incomingBytes) {
    while (
      connection.events.length > 0 &&
      (connection.events.length >= this.limits.maxEvents ||
        connection.retainedBytes + incomingBytes > this.limits.maxBytes)
    ) {
      const removed = connection.events.shift();
      connection.retainedBytes -= removed.storedByteLength;
      connection.droppedEventCount += 1;
      connection.truncated = true;
    }
  }

  snapshot() {
    return Array.from(this.connections.values(), (connection) => ({
      ...connection,
      events: [...connection.events]
    }));
  }
}

export function connectionMetadata(connection) {
  const { events, ...metadata } = connection;
  return metadata;
}
