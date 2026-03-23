import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  ApplicationStatus,
  CopilotMessage,
  CopilotWorkspace,
  JobApplication,
  UpdateApplicationBody,
  UpdateProfileBody
} from "../types/copilot.js";

const dataDir = path.resolve(process.cwd(), "data");
const workspaceFile = path.join(dataDir, "workspace.json");

function nowIso() {
  return new Date().toISOString();
}

function createId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function createDefaultApplication(overrides: Partial<JobApplication> = {}): JobApplication {
  const now = nowIso();

  return {
    id: createId("app"),
    company: "示例公司",
    role: "产品运营",
    status: "draft",
    jdText:
      "负责用户增长、活动运营和跨团队协作，要求具备数据分析能力、沟通推动能力和项目执行力。",
    resumeSource:
      "3 年互联网运营经验，负责活动策划、跨部门协调、用户留存分析和复盘。曾独立负责一次拉新活动，活动周期 2 周，新增注册用户 1800+。",
    tailoredResume: "",
    matchAnalysis: "",
    interviewPack: "",
    notes: "先把经历写成结果导向，再针对 JD 改写。",
    chatHistory: [],
    createdAt: now,
    updatedAt: now,
    ...overrides
  };
}

function createDefaultWorkspace(): CopilotWorkspace {
  return {
    profile: {
      id: "profile_default",
      fullName: "求职用户",
      headline: "不会写提示词，但想把简历改得更容易拿到回复",
      targetRole: "运营 / 产品 / 互联网岗位",
      experienceLevel: "1-5 年",
      strengths: ["活动运营", "跨团队协作", "数据复盘"],
      background:
        "我希望把已有经历翻译成更贴近 JD 的表达，减少盲投和无回复。",
    },
    applications: [
      createDefaultApplication(),
      createDefaultApplication({
        company: "某 SaaS 公司",
        role: "用户增长",
        jdText:
          "负责增长项目推进、用户漏斗分析和实验设计，要求具备 SQL 或数据分析经验，能独立推动跨部门项目。",
        resumeSource:
          "负责过社群增长和活动增长，和产品、设计、销售配合落地多个项目，能用 Excel 做基础分析。",
        notes: "突出跨部门推进和数据分析。",
      }),
    ],
  };
}

async function ensureWorkspaceFile() {
  await mkdir(dataDir, { recursive: true });

  try {
    await readFile(workspaceFile, "utf-8");
  } catch {
    await writeWorkspace(createDefaultWorkspace());
  }
}

async function readWorkspace(): Promise<CopilotWorkspace> {
  await ensureWorkspaceFile();
  const raw = await readFile(workspaceFile, "utf-8");
  return JSON.parse(raw) as CopilotWorkspace;
}

async function writeWorkspace(workspace: CopilotWorkspace) {
  await mkdir(dataDir, { recursive: true });
  await writeFile(workspaceFile, JSON.stringify(workspace, null, 2), "utf-8");
}

function mergeDefined<T extends object>(current: T, patch: Partial<T>): T {
  const entries = Object.entries(patch).filter(([, value]) => value !== undefined) as Array<
    [keyof T, T[keyof T]]
  >;

  return Object.assign({}, current, Object.fromEntries(entries));
}

export async function getWorkspace() {
  return readWorkspace();
}

export async function updateProfile(update: UpdateProfileBody) {
  const workspace = await readWorkspace();
  workspace.profile = mergeDefined(workspace.profile, update);
  await writeWorkspace(workspace);
  return workspace.profile;
}

export async function createApplication(input: { company?: string; role?: string }) {
  const workspace = await readWorkspace();
  const application = createDefaultApplication({
    company: input.company?.trim() || "新公司",
    role: input.role?.trim() || "新岗位",
  });

  workspace.applications = [application, ...workspace.applications];
  await writeWorkspace(workspace);
  return application;
}

export async function updateApplication(applicationId: string, update: UpdateApplicationBody) {
  const workspace = await readWorkspace();
  const application = workspace.applications.find((item) => item.id === applicationId);

  if (!application) {
    return null;
  }

  Object.assign(application, mergeDefined(application, update), { updatedAt: nowIso() });
  await writeWorkspace(workspace);
  return application;
}

export async function appendApplicationMessage(
  applicationId: string,
  message: Omit<CopilotMessage, "id" | "createdAt">
) {
  const workspace = await readWorkspace();
  const application = workspace.applications.find((item) => item.id === applicationId);

  if (!application) {
    return null;
  }

  application.chatHistory.push({
    id: createId("msg"),
    role: message.role,
    content: message.content,
    createdAt: nowIso(),
  });
  application.updatedAt = nowIso();
  await writeWorkspace(workspace);
  return application;
}

function extractSection(label: string, content: string) {
  const pattern = new RegExp(`\\[${label}\\]\\s*([\\s\\S]*?)(?=\\n\\[[A-Z_]+\\]|$)`);
  return content.match(pattern)?.[1]?.trim() ?? "";
}

export async function saveGenerationResult(
  applicationId: string,
  fullText: string,
  userPrompt: string
) {
  const workspace = await readWorkspace();
  const application = workspace.applications.find((item) => item.id === applicationId);

  if (!application) {
    return null;
  }

  application.matchAnalysis = extractSection("JD_MATCH", fullText);
  application.tailoredResume = extractSection("TAILORED_RESUME", fullText);
  application.interviewPack = extractSection("INTERVIEW_PACK", fullText);
  application.chatHistory.push(
    {
      id: createId("msg"),
      role: "user",
      content: userPrompt,
      createdAt: nowIso(),
    },
    {
      id: createId("msg"),
      role: "assistant",
      content: fullText,
      createdAt: nowIso(),
    }
  );
  application.updatedAt = nowIso();

  if (application.tailoredResume && application.matchAnalysis) {
    application.status = "ready_to_apply" as ApplicationStatus;
  }

  await writeWorkspace(workspace);
  return application;
}
