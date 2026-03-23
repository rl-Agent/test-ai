export async function streamSse<TPayload>(
  url: string,
  payload: TPayload,
  handlers: {
    onChunk: (text: string) => void;
    onDone?: (fullText: string) => void;
    onError?: (message: string) => void;
  }
) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok || !response.body) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");

  let buffer = "";
  let fullText = "";

  while (true) {
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";

    for (const eventBlock of events) {
      const lines = eventBlock.split("\n");
      const event = lines.find((line) => line.startsWith("event:"))?.replace("event:", "").trim();
      const dataLine = lines.find((line) => line.startsWith("data:"));

      if (!dataLine) {
        continue;
      }

      const payloadText = dataLine.replace("data:", "").trim();
      const data = JSON.parse(payloadText) as { content?: string; message?: string };

      if (event === "chunk" && data.content) {
        fullText += data.content;
        handlers.onChunk(data.content);
      }

      if (event === "done") {
        handlers.onDone?.(data.content ?? fullText);
      }

      if (event === "error") {
        handlers.onError?.(data.message ?? "Unknown SSE error");
      }
    }
  }
}
