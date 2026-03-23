import { useEffect, useMemo, useState } from "react";
import { ChatPanel } from "./components/ChatPanel";
import { streamSse } from "./lib/sse";
import { useWorkbenchStore, type JobApplication } from "./store/useWorkbenchStore";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3002/api";

function statusLabel(status: JobApplication["status"]) {
  const map: Record<JobApplication["status"], string> = {
    draft: "草稿",
    ready_to_apply: "待投递",
    applied: "已投递",
    interviewing: "面试中",
    closed: "已关闭"
  };

  return map[status];
}

function splitStrengths(input: string) {
  return input
    .split(/[,\n，]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function App() {
  const {
    profile,
    applications,
    selectedApplicationId,
    loading,
    setBootstrap,
    setSelectedApplicationId,
    upsertApplication,
    updateSelectedApplicationField,
    setProfileField,
    setProfileStrengths,
    updateLastAssistantMessage,
    setLoading
  } = useWorkbenchStore();
  const [requestPrompt, setRequestPrompt] = useState("请帮我把简历改成更贴近这个 JD 的版本。");
  const [saveMessage, setSaveMessage] = useState("");

  const selectedApplication = useMemo(
    () => applications.find((item) => item.id === selectedApplicationId) ?? null,
    [applications, selectedApplicationId]
  );

  useEffect(() => {
    void (async () => {
      const response = await fetch(`${apiBaseUrl}/copilot/bootstrap`);
      const data = (await response.json()) as {
        profile: NonNullable<typeof profile>;
        applications: JobApplication[];
      };
      setBootstrap(data);
    })();
  }, [setBootstrap]);

  async function handleCreateApplication() {
    const response = await fetch(`${apiBaseUrl}/copilot/applications`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        company: "新公司",
        role: "新岗位"
      })
    });
    const application = (await response.json()) as JobApplication;
    upsertApplication(application);
  }

  async function handleSaveProfile() {
    if (!profile) {
      return;
    }

    await fetch(`${apiBaseUrl}/copilot/profile`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile)
    });
    setSaveMessage("已保存用户画像");
    window.setTimeout(() => setSaveMessage(""), 1800);
  }

  async function handleSaveApplication() {
    if (!selectedApplication) {
      return;
    }

    const response = await fetch(`${apiBaseUrl}/copilot/applications/${selectedApplication.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        company: selectedApplication.company,
        role: selectedApplication.role,
        status: selectedApplication.status,
        jdText: selectedApplication.jdText,
        resumeSource: selectedApplication.resumeSource,
        notes: selectedApplication.notes
      })
    });

    const application = (await response.json()) as JobApplication;
    upsertApplication(application);
    setSaveMessage("已保存当前岗位工作区");
    window.setTimeout(() => setSaveMessage(""), 1800);
  }

  async function handleGenerate() {
    if (!selectedApplication || loading) {
      return;
    }

    setLoading(true);

    try {
      await streamSse(
        `${apiBaseUrl}/copilot/applications/${selectedApplication.id}/generate`,
        {
          userPrompt: requestPrompt
        },
        {
          onChunk: updateLastAssistantMessage,
          onDone: async () => {
            const response = await fetch(`${apiBaseUrl}/copilot/bootstrap`);
            const data = (await response.json()) as {
              profile: NonNullable<typeof profile>;
              applications: JobApplication[];
            };
            setBootstrap(data);
            setSelectedApplicationId(selectedApplication.id);
          },
          onError: (message) => updateLastAssistantMessage(`\n\n[error] ${message}`)
        }
      );
    } finally {
      setLoading(false);
    }
  }

  if (!profile || !selectedApplication) {
    return (
      <main className="flex min-h-screen items-center justify-center text-slate-200">
        正在加载求职 Copilot 工作区...
      </main>
    );
  }

  return (
    <main className="min-h-screen px-4 py-6 text-slate-100 md:px-6">
      <div className="mx-auto grid max-w-[1600px] gap-6 xl:grid-cols-[280px_minmax(0,1fr)_420px]">
        <aside className="rounded-[32px] border border-white/10 bg-slate-950/75 p-5 shadow-soft">
          <div>
            <div className="text-xs uppercase tracking-[0.3em] text-brand">Qwen Job Copilot</div>
            <h1 className="mt-3 text-2xl font-semibold text-white">岗位工作区</h1>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              给不会写提示词的求职者做一个可保存、可复用、可追踪的 JD 定制助手。
            </p>
          </div>

          <button
            type="button"
            onClick={handleCreateApplication}
            className="mt-5 w-full rounded-2xl bg-brand px-4 py-3 text-sm font-semibold text-white transition hover:brightness-110"
          >
            新建投递岗位
          </button>

          <div className="mt-6 space-y-3">
            {applications.map((application) => (
              <button
                key={application.id}
                type="button"
                onClick={() => setSelectedApplicationId(application.id)}
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  application.id === selectedApplicationId
                    ? "border-brand bg-brand/15"
                    : "border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm font-semibold text-white">{application.role}</div>
                  <span className="rounded-full border border-white/10 px-2 py-1 text-[11px] text-slate-300">
                    {statusLabel(application.status)}
                  </span>
                </div>
                <div className="mt-2 text-sm text-slate-400">{application.company}</div>
                <p className="mt-3 line-clamp-3 text-xs leading-6 text-slate-500">
                  {application.jdText}
                </p>
              </button>
            ))}
          </div>
        </aside>

        <section className="space-y-6">
          <div className="rounded-[32px] border border-white/10 bg-white/5 p-6 shadow-soft backdrop-blur">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="inline-flex rounded-full border border-brand/30 bg-brand/10 px-4 py-1 text-xs tracking-[0.3em] text-brand">
                  CHATGPT-LIKE, BUT STRUCTURED
                </div>
                <h2 className="mt-4 text-3xl font-semibold text-white">
                  {selectedApplication.role} / {selectedApplication.company}
                </h2>
                <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-300">
                  左边是岗位列表，中间是 JD 与简历工作区，右边是 AI 对话和输出结果。每个岗位都是一个持久化对象，不是一次性聊天记录。
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-slate-300">
                当前状态：{statusLabel(selectedApplication.status)}
                {saveMessage ? <div className="mt-2 text-brand">{saveMessage}</div> : null}
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
            <section className="rounded-[28px] border border-white/10 bg-slate-950/70 p-5 shadow-soft">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-white">求职者画像</h3>
                  <p className="mt-1 text-sm text-slate-400">这部分会参与每次生成，避免每次从零解释自己。</p>
                </div>
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="rounded-full border border-white/15 px-4 py-2 text-sm text-slate-200 transition hover:border-white/30 hover:bg-white/5"
                >
                  保存画像
                </button>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <label className="text-sm text-slate-300">
                  姓名
                  <input
                    value={profile.fullName}
                    onChange={(event) => setProfileField("fullName", event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none"
                  />
                </label>
                <label className="text-sm text-slate-300">
                  目标岗位
                  <input
                    value={profile.targetRole}
                    onChange={(event) => setProfileField("targetRole", event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none"
                  />
                </label>
                <label className="text-sm text-slate-300 md:col-span-2">
                  个人标题
                  <input
                    value={profile.headline}
                    onChange={(event) => setProfileField("headline", event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none"
                  />
                </label>
                <label className="text-sm text-slate-300">
                  经验阶段
                  <input
                    value={profile.experienceLevel}
                    onChange={(event) => setProfileField("experienceLevel", event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none"
                  />
                </label>
                <label className="text-sm text-slate-300">
                  核心优势
                  <input
                    value={profile.strengths.join("，")}
                    onChange={(event) => setProfileStrengths(splitStrengths(event.target.value))}
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none"
                  />
                </label>
                <label className="text-sm text-slate-300 md:col-span-2">
                  背景补充
                  <textarea
                    value={profile.background}
                    onChange={(event) => setProfileField("background", event.target.value)}
                    className="mt-2 min-h-[120px] w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none"
                  />
                </label>
              </div>
            </section>

            <section className="rounded-[28px] border border-white/10 bg-slate-950/70 p-5 shadow-soft">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-white">投递工作区</h3>
                  <p className="mt-1 text-sm text-slate-400">每个岗位都有自己的 JD、原始简历、备注和 AI 输出。</p>
                </div>
                <button
                  type="button"
                  onClick={handleSaveApplication}
                  className="rounded-full border border-white/15 px-4 py-2 text-sm text-slate-200 transition hover:border-white/30 hover:bg-white/5"
                >
                  保存岗位
                </button>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <label className="text-sm text-slate-300">
                  公司
                  <input
                    value={selectedApplication.company}
                    onChange={(event) =>
                      updateSelectedApplicationField("company", event.target.value)
                    }
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none"
                  />
                </label>
                <label className="text-sm text-slate-300">
                  岗位
                  <input
                    value={selectedApplication.role}
                    onChange={(event) => updateSelectedApplicationField("role", event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none"
                  />
                </label>
                <label className="text-sm text-slate-300 md:col-span-2">
                  JD
                  <textarea
                    value={selectedApplication.jdText}
                    onChange={(event) =>
                      updateSelectedApplicationField("jdText", event.target.value)
                    }
                    className="mt-2 min-h-[180px] w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none"
                  />
                </label>
                <label className="text-sm text-slate-300 md:col-span-2">
                  原始简历
                  <textarea
                    value={selectedApplication.resumeSource}
                    onChange={(event) =>
                      updateSelectedApplicationField("resumeSource", event.target.value)
                    }
                    className="mt-2 min-h-[220px] w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none"
                  />
                </label>
                <label className="text-sm text-slate-300 md:col-span-2">
                  额外备注
                  <textarea
                    value={selectedApplication.notes}
                    onChange={(event) => updateSelectedApplicationField("notes", event.target.value)}
                    className="mt-2 min-h-[120px] w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none"
                  />
                </label>
              </div>

              <div className="mt-4 rounded-2xl border border-brand/20 bg-brand/10 p-4">
                <div className="text-sm font-semibold text-white">本轮生成目标</div>
                <textarea
                  value={requestPrompt}
                  onChange={(event) => setRequestPrompt(event.target.value)}
                  className="mt-3 min-h-[90px] w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-slate-100 outline-none"
                />
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={loading}
                  className="mt-4 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "正在生成..." : "生成 JD 定制结果"}
                </button>
              </div>
            </section>
          </div>

          <section className="grid gap-6 xl:grid-cols-3">
            <article className="rounded-[28px] border border-white/10 bg-slate-950/70 p-5 shadow-soft">
              <h3 className="text-lg font-semibold text-white">JD 匹配分析</h3>
              <pre className="mt-4 whitespace-pre-wrap break-words font-sans text-sm leading-7 text-slate-300">
                {selectedApplication.matchAnalysis || "生成后会在这里显示匹配点、缺口和投递建议。"}
              </pre>
            </article>
            <article className="rounded-[28px] border border-white/10 bg-slate-950/70 p-5 shadow-soft">
              <h3 className="text-lg font-semibold text-white">定制简历</h3>
              <pre className="mt-4 whitespace-pre-wrap break-words font-sans text-sm leading-7 text-slate-300">
                {selectedApplication.tailoredResume || "生成后会在这里显示可直接复制的简历版本。"}
              </pre>
            </article>
            <article className="rounded-[28px] border border-white/10 bg-slate-950/70 p-5 shadow-soft">
              <h3 className="text-lg font-semibold text-white">面试包</h3>
              <pre className="mt-4 whitespace-pre-wrap break-words font-sans text-sm leading-7 text-slate-300">
                {selectedApplication.interviewPack || "生成后会在这里显示高概率问题、回答草稿和自我介绍。"}
              </pre>
            </article>
          </section>
        </section>

        <ChatPanel messages={selectedApplication.chatHistory} loading={loading} />
      </div>
    </main>
  );
}

export default App;
