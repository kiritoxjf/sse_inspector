import assert from "node:assert/strict";
import test from "node:test";
import worker from "../worker/index.js";

async function readSseResponse(request) {
  const response = await worker.fetch(request, {});
  return { response, body: await response.text() };
}

test("Cloudflare Worker streams native EventSource fixture data", async () => {
  const { response, body } = await readSseResponse(
    new Request("https://demo.test/sse?count=1&delay=1")
  );

  assert.equal(response.headers.get("content-type"), "text/event-stream; charset=utf-8");
  assert.match(body, /event: message/);
  assert.match(body, /"source":"cloudflare-worker"/);
  assert.match(body, /event: complete/);
});

test("Cloudflare Worker streams POST fetch SSE responses", async () => {
  const { response, body } = await readSseResponse(
    new Request("https://demo.test/fetch-sse?count=1&delay=1", { method: "POST" })
  );

  assert.equal(response.status, 200);
  assert.match(body, /"data":\{"sequence":1/);
});

test("Cloudflare Worker delegates static resources to the assets binding", async () => {
  const response = await worker.fetch(
    new Request("https://demo.test/privacy.html"),
    { ASSETS: { fetch: async () => new Response("privacy fixture") } }
  );

  assert.equal(await response.text(), "privacy fixture");
});
