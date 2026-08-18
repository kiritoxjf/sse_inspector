export class SseParser {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.buffer = "";
    this.lastEventId = undefined;
    this.resetEvent();
  }

  push(chunk) {
    this.buffer += chunk;
    this.consume(false);
  }

  finish() {
    this.consume(true);
    this.buffer = "";
  }

  resetEvent() {
    this.dataLines = [];
    this.eventName = "message";
  }

  consume(flush) {
    let lineStart = 0;
    let index = 0;

    while (index < this.buffer.length) {
      const character = this.buffer[index];
      if (character !== "\r" && character !== "\n") {
        index += 1;
        continue;
      }

      if (character === "\r" && index + 1 === this.buffer.length && !flush) {
        break;
      }

      const line = this.buffer.slice(lineStart, index);
      if (character === "\r" && this.buffer[index + 1] === "\n") {
        index += 2;
      } else {
        index += 1;
      }
      lineStart = index;
      this.processLine(line);
    }

    this.buffer = this.buffer.slice(lineStart);
  }

  processLine(line) {
    if (line === "") {
      this.dispatchEvent();
      return;
    }
    if (line.startsWith(":")) {
      return;
    }

    const separator = line.indexOf(":");
    const field = separator === -1 ? line : line.slice(0, separator);
    let value = separator === -1 ? "" : line.slice(separator + 1);
    if (value.startsWith(" ")) {
      value = value.slice(1);
    }

    if (field === "data") {
      this.dataLines.push(value);
    } else if (field === "event") {
      this.eventName = value || "message";
    } else if (field === "id" && !value.includes("\0")) {
      this.lastEventId = value || undefined;
    }
  }

  dispatchEvent() {
    if (this.dataLines.length === 0) {
      this.resetEvent();
      return;
    }

    this.onEvent({
      eventName: this.eventName,
      eventId: this.lastEventId,
      rawData: this.dataLines.join("\n")
    });
    this.resetEvent();
  }
}
