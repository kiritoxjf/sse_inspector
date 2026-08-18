import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const directory = fileURLToPath(new URL(".", import.meta.url));
const publicDirectory = join(directory, "public");
const port = Number(process.env.PORT ?? 4173);

function boundedInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) ? Math.min(Math.max(parsed, 1), 500) : fallback;
}

function sendSse(request, response, searchParams) {
  const count = boundedInteger(searchParams.get("count"), 8);
  const delay = boundedInteger(searchParams.get("delay"), 250);
  let sequence = 0;

  response.writeHead(200, {
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "Content-Type": "text/event-stream; charset=utf-8"
  });
  response.write("retry: 1200\n: SSE Inspector local fixture\n\n");

  const timer = setInterval(() => {
    sequence += 1;
    if (sequence === 3) {
      response.write(`id: ${sequence}\nevent: tool_call\ndata: {"name":"search","arguments":{"query":"楼宇评级"}}\n\n`);
    } else if (sequence === 5) {
      response.write(`id: ${sequence}\nevent: malformed\ndata: {"unfinished":\n\n`);
    } else if (sequence === 7) {
      response.write(`id: ${sequence}\nevent: multiline\ndata: first line\ndata: second line\n\n`);
    } else {
      response.write(
        `id: ${sequence}\nevent: message\ndata: ${JSON.stringify({
          code: "1",
          data: {
            sequence,
            delta: `token-${sequence}`,
            approveFlag: true,
            copyFlag: false,
            source: "demo"
          },
          errCode: "",
          msg: "Success",
          success: true
        })}\n\n`
      );
    }

    if (sequence >= count) {
      response.write(`event: complete\ndata: {"count":${count}}\n\n`);
      clearInterval(timer);
      response.end();
    }
  }, delay);

  request.on("close", () => clearInterval(timer));
}

async function serveFile(response, pathname) {
  const normalizedPath = pathname === "/" ? "/index.html" : pathname;
  const filename = join(publicDirectory, normalizedPath);
  if (!filename.startsWith(publicDirectory)) {
    response.writeHead(403).end();
    return;
  }

  try {
    const metadata = await stat(filename);
    if (!metadata.isFile()) {
      response.writeHead(404).end();
      return;
    }
    const contentType = extname(filename) === ".js" ? "text/javascript" : "text/html; charset=utf-8";
    response.writeHead(200, { "Content-Type": contentType });
    createReadStream(filename).pipe(response);
  } catch {
    response.writeHead(404).end();
  }
}

const server = createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (url.pathname === "/sse" && request.method === "GET") {
    sendSse(request, response, url.searchParams);
    return;
  }
  if (url.pathname === "/fetch-sse" && request.method === "POST") {
    sendSse(request, response, url.searchParams);
    return;
  }
  void serveFile(response, url.pathname);
});

server.listen(port, () => {
  console.log(`SSE demo listening at http://localhost:${port}`);
});
