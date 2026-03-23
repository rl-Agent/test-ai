import OpenAI from "openai";
import type { Response } from "express";
import type { ChatMessage } from "../types/ai.js";

function getClient() {
  const apiKey = process.env.QWEN_API_KEY;
  const baseURL =
    process.env.QWEN_BASE_URL ?? "https://dashscope.aliyuncs.com/compatible-mode/v1";

  if (!apiKey) {
    throw new Error("QWEN_API_KEY is missing. Please set it in backend/.env.");
  }

  return new OpenAI({
    apiKey,
    baseURL
  });
}

export function initSse(res: Response) {
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();
}

function writeEvent(res: Response, event: string, data: unknown) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

export async function streamChatCompletion(
  res: Response,
  messages: ChatMessage[],
  options?: {
    onComplete?: (fullText: string) => Promise<void> | void;
  }
) {
  initSse(res);
  const client = getClient();
  const model = process.env.QWEN_MODEL ?? "qwen-plus";

  const stream = await client.chat.completions.create({
    model,
    stream: true,
    messages
  });

  let fullText = "";

  try {
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content ?? "";

      if (!delta) {
        continue;
      }

      fullText += delta;
      writeEvent(res, "chunk", { content: delta });
    }

    await options?.onComplete?.(fullText);
    writeEvent(res, "done", { content: fullText });
    res.end();
  } catch (error) {
    writeEvent(res, "error", {
      message: error instanceof Error ? error.message : "Unknown streaming error"
    });
    res.end();
  }
}
