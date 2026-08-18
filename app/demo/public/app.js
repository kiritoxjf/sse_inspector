const status = document.querySelector("#status");
const log = document.querySelector("#log");
let source;
let fetchController;

function write(message) {
  log.textContent += `${new Date().toLocaleTimeString()} ${message}\n`;
  log.scrollTop = log.scrollHeight;
}

function stop() {
  source?.close();
  source = undefined;
  fetchController?.abort();
  fetchController = undefined;
  status.textContent = "已停止";
}

function start(count) {
  stop();
  source = new EventSource(`/sse?count=${count}&delay=${count > 20 ? 12 : 250}`);
  status.textContent = "连接中";
  source.onopen = () => {
    status.textContent = "已连接";
    write("open");
  };
  source.onmessage = (event) => write(`message #${event.lastEventId}: ${event.data}`);
  source.addEventListener("tool_call", (event) => write(`tool_call #${event.lastEventId}: ${event.data}`));
  source.addEventListener("malformed", (event) => write(`malformed #${event.lastEventId}: ${event.data}`));
  source.addEventListener("multiline", (event) => write(`multiline #${event.lastEventId}: ${event.data}`));
  source.addEventListener("complete", (event) => {
    write(`complete: ${event.data}`);
    stop();
  });
  source.onerror = () => {
    if (source?.readyState !== EventSource.CLOSED) {
      status.textContent = "连接异常";
      write("error");
    }
  };
}

document.querySelector("#start").addEventListener("click", () => start(8));
document.querySelector("#burst").addEventListener("click", () => start(100));
document.querySelector("#fetch-stream").addEventListener("click", async () => {
  stop();
  fetchController = new AbortController();
  status.textContent = "Fetch 连接中";

  try {
    const response = await fetch("/fetch-sse?count=8&delay=250", {
      method: "POST",
      signal: fetchController.signal
    });
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    status.textContent = "Fetch 已连接";

    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      write(`fetch chunk: ${decoder.decode(value, { stream: true }).trim()}`);
    }
    write("fetch complete");
    status.textContent = "Fetch 已完成";
  } catch (error) {
    if (error.name !== "AbortError") {
      write(`fetch error: ${error.message}`);
      status.textContent = "Fetch 异常";
    }
  } finally {
    fetchController = undefined;
  }
});
document.querySelector("#stop").addEventListener("click", stop);
document.querySelector("#clear").addEventListener("click", () => {
  log.textContent = "";
});
