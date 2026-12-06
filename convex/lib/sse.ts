// Minimal Server-Sent Events parser for OpenRouter's streaming responses.
// Feed it decoded text in any chunk sizes; it calls `onData` once per complete
// `data:` event. Comment lines (": OPENROUTER PROCESSING") and the "[DONE]"
// sentinel are skipped.

export function createSseParser(onData: (data: string) => void) {
  let buffer = "";
  let dataLines: string[] = [];

  const flushEvent = () => {
    if (dataLines.length === 0) return;
    const data = dataLines.join("\n");
    dataLines = [];
    if (data !== "[DONE]") onData(data);
  };

  const handleLine = (raw: string) => {
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    if (line === "") return flushEvent();
    if (line.startsWith(":")) return; // keep-alive comment
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "data") dataLines.push(value);
  };

  return {
    push(text: string) {
      buffer += text;
      let nl: number;
      while ((nl = buffer.indexOf("\n")) !== -1) {
        handleLine(buffer.slice(0, nl));
        buffer = buffer.slice(nl + 1);
      }
    },
    end() {
      if (buffer) handleLine(buffer);
      buffer = "";
      flushEvent();
    },
  };
}

/** Pull the text delta (or a mid-stream error) out of one chat.completion.chunk payload. */
export function parseChatChunk(data: string): { delta: string; error?: string } {
  try {
    const json = JSON.parse(data);
    if (json.error) return { delta: "", error: json.error.message ?? "Model error" };
    return { delta: json.choices?.[0]?.delta?.content ?? "" };
  } catch {
    return { delta: "" };
  }
}
