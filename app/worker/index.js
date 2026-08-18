const encoder = new TextEncoder();

function boundedInteger(value, fallback, maximum) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) ? Math.min(Math.max(parsed, 1), maximum) : fallback;
}

function eventLines(sequence) {
  if (sequence === 3) {
    return `id: ${sequence}\nevent: tool_call\ndata: {"name":"search","arguments":{"query":"楼宇评级"}}\n\n`;
  }
  if (sequence === 5) {
    return `id: ${sequence}\nevent: malformed\ndata: {"unfinished":\n\n`;
  }
  if (sequence === 7) {
    return `id: ${sequence}\nevent: multiline\ndata: first line\ndata: second line\n\n`;
  }

  return `id: ${sequence}\nevent: message\ndata: ${JSON.stringify({
    code: "1",
    data: {
      sequence,
      delta: `token-${sequence}`,
      approveFlag: true,
      copyFlag: false,
      source: "cloudflare-worker"
    },
    errCode: "",
    msg: "Success",
    success: true
  })}\n\n`;
}

function createSseResponse(request, count, delay) {
  let timer;
  let closed = false;
  let controller;

  const close = () => {
    if (closed) {
      return;
    }
    closed = true;
    clearTimeout(timer);
    try {
      controller?.close();
    } catch {
      // The client may have cancelled the stream already.
    }
  };

  const stream = new ReadableStream({
    start(streamController) {
      controller = streamController;
      controller.enqueue(encoder.encode("retry: 1200\n: SSE Inspector Cloudflare fixture\n\n"));
      let sequence = 0;

      const sendNext = () => {
        if (closed) {
          return;
        }

        sequence += 1;
        controller.enqueue(encoder.encode(eventLines(sequence)));
        if (sequence >= count) {
          controller.enqueue(encoder.encode(`event: complete\ndata: {"count":${count}}\n\n`));
          close();
          return;
        }
        timer = setTimeout(sendNext, delay);
      };

      request.signal.addEventListener("abort", close, { once: true });
      timer = setTimeout(sendNext, delay);
    },
    cancel() {
      close();
    }
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-cache, no-transform",
      "Content-Type": "text/event-stream; charset=utf-8"
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const count = boundedInteger(url.searchParams.get("count"), 8, 500);
    const delay = boundedInteger(url.searchParams.get("delay"), 250, 10_000);

    if (url.pathname === "/sse" && request.method === "GET") {
      return createSseResponse(request, count, delay);
    }
    if (url.pathname === "/fetch-sse" && request.method === "POST") {
      return createSseResponse(request, count, delay);
    }

    return env.ASSETS.fetch(request);
  }
};
