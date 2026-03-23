import { Router } from "express";
import { streamChatCompletion } from "../services/qwenClient.js";
import type { ChatRequestBody, CodeExplainRequestBody } from "../types/ai.js";

const router = Router();

router.post("/chat", async (req, res) => {
  const body = req.body as ChatRequestBody;

  if (!body.messages?.length) {
    return res.status(400).json({ message: "messages is required" });
  }

  try {
    await streamChatCompletion(res, body.messages);
  } catch (error) {
    if (!res.headersSent) {
      return res.status(500).json({
        message: error instanceof Error ? error.message : "Chat request failed"
      });
    }
  }
});

router.post("/code/explain", async (req, res) => {
  const body = req.body as CodeExplainRequestBody;

  if (!body.code?.trim()) {
    return res.status(400).json({ message: "code is required" });
  }

  const language = body.language?.trim() || "unknown";
  const question =
    body.question?.trim() || "请解释这段代码的功能、执行流程、关键语法和可能的优化点。";

  try {
    await streamChatCompletion(res, [
      {
        role: "system",
        content:
          "你是一名资深中文全栈工程师，擅长给中国开发者讲解代码。请用清晰、结构化、易理解的中文回答。"
      },
      {
        role: "user",
        content: `请讲解下面这段 ${language} 代码。\n\n问题：${question}\n\n代码：\n\`\`\`${language}\n${body.code}\n\`\`\``
      }
    ]);
  } catch (error) {
    if (!res.headersSent) {
      return res.status(500).json({
        message: error instanceof Error ? error.message : "Code explain request failed"
      });
    }
  }
});

export default router;
