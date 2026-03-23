import type { Message } from "../store/useWorkbenchStore";

interface ChatPanelProps {
  messages: Message[];
  loading: boolean;
}

export function ChatPanel({ messages, loading }: ChatPanelProps) {
  return (
    <div className="flex min-h-[360px] flex-col gap-4 rounded-[28px] border border-slate-800 bg-slate-950/80 p-5 shadow-soft">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Copilot 对话</h2>
          <p className="mt-1 text-sm text-slate-400">这里保存每次针对某个 JD 的生成记录。</p>
        </div>
        {loading ? <span className="text-sm text-brand">生成中...</span> : null}
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 p-6 text-sm leading-7 text-slate-300">
            先填写 JD 和原始简历，然后生成一版定制输出。后续每次追问都会保存在这个岗位工作区里。
          </div>
        ) : null}

        {messages.map((message, index) => (
          <article
            key={`${message.role}-${index}`}
            className={`rounded-2xl p-4 ${
              message.role === "user" ? "bg-white/5" : "bg-brand/10"
            }`}
          >
            <div className="mb-2 text-xs uppercase tracking-[0.2em] text-slate-400">
              {message.role === "user" ? "You" : "Copilot"}
            </div>
            <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-7 text-slate-100">
              {message.content}
            </pre>
          </article>
        ))}
      </div>
    </div>
  );
}
