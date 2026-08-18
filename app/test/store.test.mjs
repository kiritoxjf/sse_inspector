import assert from "node:assert/strict";
import test from "node:test";
import {
  StreamSessionStore,
  parseEventData,
  redactUrl
} from "../extension/store.js";
import { SseParser } from "../extension/sse-parser.js";

test("redacts sensitive URL query values", () => {
  const redacted = redactUrl("https://example.test/sse?token=secret&safe=value#fragment");
  assert.equal(redacted, "https://example.test/sse?token=REDACTED&safe=value");
});

test("classifies JSON, malformed JSON, and text", () => {
  assert.deepEqual(parseEventData('{"delta":"hello"}'), {
    parseStatus: "json",
    parsedData: { delta: "hello" }
  });
  assert.deepEqual(parseEventData('{"delta":'), { parseStatus: "invalid-json" });
  assert.deepEqual(parseEventData("plain text"), { parseStatus: "text" });
});

test("keeps a data object for the expandable preview", () => {
  const result = parseEventData(
    '{"code":"1","data":{"approveFlag":true,"copyFlag":false},"success":true}'
  );

  assert.equal(result.parseStatus, "json");
  assert.deepEqual(result.parsedData.data, {
    approveFlag: true,
    copyFlag: false
  });
});

test("accepts direct and empty JSON objects", () => {
  assert.deepEqual(parseEventData('{"code":"1","success":true}'), {
    parseStatus: "json",
    parsedData: { code: "1", success: true }
  });
  assert.deepEqual(parseEventData("{}"), {
    parseStatus: "json",
    parsedData: {}
  });
});

test("parses SSE events across chunk boundaries", () => {
  const events = [];
  const parser = new SseParser((event) => events.push(event));
  parser.push("id: event-1\r");
  parser.push("\nevent: message\r\ndata: {\"code\":\"1\",\"data\":{\"approveFlag\":true}}\r\n\r\n");
  parser.push(": ignored comment\n");
  parser.push("event: multiline\ndata: first line\ndata: second line\n\n");
  parser.finish();

  assert.deepEqual(events, [
    {
      eventName: "message",
      eventId: "event-1",
      rawData: '{"code":"1","data":{"approveFlag":true}}'
    },
    {
      eventName: "multiline",
      eventId: "event-1",
      rawData: "first line\nsecond line"
    }
  ]);
});

test("evicts old events when the event capacity is reached", () => {
  const store = new StreamSessionStore({ maxEvents: 2, maxBytes: 1024, maxEventBytes: 1024 });
  store.upsertConnection({ id: "request-1", url: "https://example.test/sse" });
  store.appendEvent("request-1", { rawData: "one" });
  store.appendEvent("request-1", { rawData: "two" });
  store.appendEvent("request-1", { rawData: "three" });

  const [connection] = store.snapshot();
  assert.deepEqual(
    connection.events.map((event) => event.rawData),
    ["two", "three"]
  );
  assert.equal(connection.droppedEventCount, 1);
  assert.equal(connection.truncated, true);
});

test("marks oversized events as truncated", () => {
  const store = new StreamSessionStore({ maxEvents: 2, maxBytes: 1024, maxEventBytes: 4 });
  store.upsertConnection({ id: "request-2" });
  const event = store.appendEvent("request-2", { rawData: "abcdef" });

  assert.equal(event.rawData, "abcd");
  assert.equal(event.parseStatus, "truncated");
  assert.equal(event.truncated, true);
});
