import { Router } from "express";
import { streamChatCompletion } from "../services/qwenClient.js";
import {
  appendApplicationMessage,
  createApplication,
  getWorkspace,
  saveGenerationResult,
  updateApplication,
  updateProfile
} from "../services/workspaceStore.js";
import type {
  CopilotGenerateBody,
  CreateApplicationBody,
  UpdateApplicationBody,
  UpdateProfileBody
} from "../types/copilot.js";

const router = Router();

router.get("/bootstrap", async (_req, res) => {
  const workspace = await getWorkspace();
  res.json(workspace);
});

router.put("/profile", async (req, res) => {
  const body = req.body as UpdateProfileBody;
  const profile = await updateProfile(body);
  res.json(profile);
});

router.post("/applications", async (req, res) => {
  const body = req.body as CreateApplicationBody;
  const application = await createApplication(body);
  res.status(201).json(application);
});

router.patch("/applications/:applicationId", async (req, res) => {
  const body = req.body as UpdateApplicationBody;
  const application = await updateApplication(req.params.applicationId, body);

  if (!application) {
    return res.status(404).json({ message: "Application not found" });
  }

  res.json(application);
});

router.post("/applications/:applicationId/generate", async (req, res) => {
  const body = req.body as CopilotGenerateBody;
  const workspace = await getWorkspace();
  const application = workspace.applications.find((item) => item.id === req.params.applicationId);

  if (!application) {
    return res.status(404).json({ message: "Application not found" });
  }

  if (!application.jdText.trim() || !application.resumeSource.trim()) {
    return res.status(400).json({ message: "jdText and resumeSource are required" });
  }

  const userPrompt =
    body.userPrompt?.trim() ||
    "请帮我把当前简历改成更贴近 JD 的版本，并补齐面试准备材料。";

  try {
    await appendApplicationMessage(req.params.applicationId, {
      role: "user",
      content: userPrompt
    });

    await streamChatCompletion(
      res,
      [
        {
          role: "system",
          content: `你是一个中文求职 Copilot，服务对象是不会写提示词的上班族。
你的目标不是泛泛而谈，而是帮助用户把已有经历翻译成更贴近 JD 的表达，提高投递后的回复率。

请严格输出以下三个区块，并使用完全一致的标签：
[JD_MATCH]
1. 用 3-5 条说明简历与 JD 的匹配点
2. 用 3-5 条说明缺口和风险
3. 给一个一句话投递建议

[TAILORED_RESUME]
1. 先给 3 条简历改写原则
2. 再输出一版可直接复制的定制简历内容
3. 使用结果导向、避免空话

[INTERVIEW_PACK]
1. 给 5 个高概率面试问题
2. 每个问题附一版口语化但专业的回答草稿
3. 最后补一个 60 秒自我介绍

不要输出标签之外的前言。`,
        },
        {
          role: "user",
          content: `用户画像：
姓名：${workspace.profile.fullName}
目标岗位：${workspace.profile.targetRole}
经验阶段：${workspace.profile.experienceLevel}
个人优势：${workspace.profile.strengths.join("、")}
背景补充：${workspace.profile.background}

目标公司：${application.company}
目标职位：${application.role}

JD：
${application.jdText}

原始简历：
${application.resumeSource}

额外说明：
${application.notes || "无"}

用户本轮诉求：
${userPrompt}`,
        },
      ],
      {
        onComplete: async (fullText) => {
          await saveGenerationResult(req.params.applicationId, fullText, userPrompt);
        },
      }
    );
  } catch (error) {
    if (!res.headersSent) {
      return res.status(500).json({
        message: error instanceof Error ? error.message : "Generate request failed"
      });
    }
  }
});

export default router;
