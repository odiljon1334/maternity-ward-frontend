"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, BarChart3, Bot, CalendarDays, Check, Loader2, Sparkles, Trash2, Users, Wallet } from "lucide-react";
import dayjs from "dayjs";
import VoiceInput from "./VoiceInput";
import ToolResultCard from "./ToolResultCard";
import { useAuthStore } from "@/stores/auth";
import { cn, getInitials } from "@/lib/utils";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  tools?: { name: string; done: boolean }[];
  toolResults?: { toolName: string; result: unknown }[];
  time: string;
}

const OY = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const QUICK = [
  { icon: BarChart3, label: "Shu oy davomati", query: () => `${OY[dayjs().month()]} oyidagi barcha xodimlar davomat xulosasini ko'rsating` },
  { icon: Wallet, label: "Maosh hisoblash", query: () => `Barcha xodimlarning ${OY[dayjs().month()]} oyidagi maoshini hisoblang` },
  { icon: CalendarDays, label: "Hafta jadvali", query: () => "Kelgusi hafta shift jadvalini ko'rsating" },
  { icon: Users, label: "Xodimlar", query: () => "Barcha xodimlar ro'yxatini ko'rsating" },
];
const TOOL_LABEL: Record<string, string> = {
  get_attendance_daily: "Kunlik davomat", get_attendance_employee: "Xodim davomati", get_dashboard_analytics: "Tahlil",
  get_dashboard_overview: "Umumiy holat", get_departments: "Bo‘limlar", get_employee: "Xodim ma’lumoti", get_employees: "Xodimlar ro‘yxati",
  get_employees_on_leave: "Ta’tildagilar", get_leave_requests: "Ta’til so‘rovlari", get_payroll_employee: "Xodim maoshi",
  get_payroll_list: "Maosh ro‘yxati", preview_payroll: "Maosh hisob-kitobi", get_schedule_employee: "Xodim grafigi",
  get_schedule_monthly: "Oylik grafik", get_shifts: "Smenalar", create_shift: "Smena yaratish",
  create_schedule_employee: "Grafik yozish", create_schedule_bulk: "Grafik (ommaviy)",
};
const now = () => new Date().toTimeString().slice(0, 5);
const STORAGE_KEY = "agent-chat-history";

// Agent javobidagi oddiy markdown: jadval, ro'yxat, **qalin** — HTML avval ekranlanadi
function md(src: string) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let o = "", table = false, list: "ul" | "ol" | null = null;
  const close = () => { if (table) { o += "</tbody></table></div>"; table = false; } if (list) { o += `</${list}>`; list = null; } };
  for (const line of esc(src).split("\n")) {
    const s = line.trim();
    if (/^\|.*\|$/.test(s)) {
      if (/^\|[\s:|-]+\|$/.test(s)) continue;
      const c = s.slice(1, -1).split("|").map((x) => x.trim());
      if (!table) { close(); o += `<div class="md-tbl"><table><thead><tr>${c.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>`; table = true; }
      else o += `<tr>${c.map((x) => `<td>${x}</td>`).join("")}</tr>`;
      continue;
    }
    const ul = s.match(/^[-*•]\s+(.*)/), ol = s.match(/^\d+[.)]\s+(.*)/);
    if (ul || ol) {
      const k = ul ? "ul" : "ol";
      if (list !== k) { close(); o += `<${k}>`; list = k; }
      o += `<li>${(ul || ol)![1]}</li>`;
      continue;
    }
    close();
    if (s) o += `<p>${s.replace(/^#+\s*/, "")}</p>`;
  }
  close();
  return o.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>");
}

export default function AgentChat() {
  const user = useAuthStore((s) => s.user);
  const name: string = user?.employee?.fullName ?? user?.username ?? "";
  const firstName = name.split(" ")[1] ?? name.split(" ")[0] ?? "";
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try {
      const saved: Message[] = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      // Eski formatdagi salomlashuv xabari tashlanadi
      setMessages(saved.filter((m) => m.id !== "0" && m.content));
    } catch { /* buzilgan tarix — e'tiborsiz */ }
  }, []);
  useEffect(() => {
    if (!streaming) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40))); } catch { /* to'lgan */ }
    }
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, streaming]);
  useEffect(() => {
    const t = taRef.current;
    if (!t) return;
    t.style.height = "";
    t.style.height = `${Math.min(140, t.scrollHeight)}px`;
  }, [input]);

  const clearChat = () => { localStorage.removeItem(STORAGE_KEY); setMessages([]); };
  const patch = (id: string, f: (m: Message) => Message) => setMessages((p) => p.map((m) => (m.id === id ? f(m) : m)));

  const send = async (text: string) => {
    if (!text.trim() || streaming) return;
    const history = [...messages.filter((m) => m.content).map((m) => ({ role: m.role, content: m.content })), { role: "user", content: text }];
    const aId = `${Date.now()}a`;
    setMessages((p) => [...p, { id: `${Date.now()}u`, role: "user", content: text, time: now() }, { id: aId, role: "assistant", content: "", tools: [], toolResults: [], time: now() }]);
    setInput("");
    setStreaming(true);
    try {
      const res = await fetch("/api/agent", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ messages: history }) });
      if (!res.ok || !res.body) {
        const error = await res.json().catch(() => null);
        throw new Error(error?.error || "AI xizmatiga ulanib bo‘lmadi");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          let d: { type: string; delta?: string; toolName?: string; result?: unknown };
          try { d = JSON.parse(line.slice(6)); } catch { continue; }
          if (d.type === "text") patch(aId, (m) => ({ ...m, content: m.content + (d.delta ?? "") }));
          if (d.type === "tool_start") patch(aId, (m) => ({ ...m, tools: [...(m.tools ?? []), { name: d.toolName!, done: false }] }));
          if (d.type === "tool_result") patch(aId, (m) => ({
            ...m,
            tools: (m.tools ?? []).map((t) => (t.name === d.toolName && !t.done ? { ...t, done: true } : t)),
            toolResults: [...(m.toolResults ?? []), { toolName: d.toolName!, result: d.result }],
          }));
        }
      }
      patch(aId, (m) => ({ ...m, time: now(), tools: m.tools?.map((t) => ({ ...t, done: true })), content: m.content || "Javob olinmadi. Qayta urinib ko‘ring." }));
    } catch (e) {
      patch(aId, (m) => ({ ...m, content: e instanceof Error && e.message ? e.message : "Xatolik yuz berdi. Qayta urinib ko‘ring.", tools: m.tools?.map((t) => ({ ...t, done: true })) }));
    } finally {
      setStreaming(false);
    }
  };

  return (
    <section className="card oc-row flex h-[calc(100vh-130px)] min-h-[520px] flex-col overflow-hidden max-sm:h-[calc(100dvh-180px)]">
      <div className="flex items-center gap-3 border-b border-[var(--border)] px-[18px] py-3.5">
        <span className="relative grid h-[42px] w-[42px] flex-shrink-0 place-items-center rounded-[14px] bg-[linear-gradient(135deg,var(--brand),var(--success))] text-white">
          <Bot className="h-5 w-5" />
          <i className="absolute -bottom-0.5 -right-0.5 h-[11px] w-[11px] rounded-full border-[2.5px] border-[var(--bg-card)] bg-[var(--success)]" />
        </span>
        <div className="min-w-0 flex-1">
          <b className="block font-semibold">StaffPlusPRO AI Agent</b>
          <span className="block truncate text-[11.5px] text-[var(--text-muted)]">Davomat · Maosh · Grafik ma’lumotlari bilan ishlaydi</span>
        </div>
        <button type="button" onClick={clearChat} disabled={streaming || !messages.length} title="Suhbatni tozalash"
          className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-[12.5px] font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--danger-strong)] disabled:opacity-40">
          <Trash2 className="h-[15px] w-[15px]" />Tozalash
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto border-b border-[var(--border)] px-[18px] py-2.5 [scrollbar-width:none]">
        {QUICK.map(({ icon: Icon, label, query }) => (
          <button key={label} type="button" disabled={streaming} onClick={() => send(query())}
            className="inline-flex flex-shrink-0 items-center gap-[7px] rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-3 py-[7px] text-[12.5px] font-semibold transition-colors hover:border-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand-strong)] disabled:opacity-40">
            <Icon className="h-3.5 w-3.5" />{label}
          </button>
        ))}
      </div>

      <div ref={listRef} className="flex flex-1 flex-col gap-4 overflow-y-auto px-[18px] py-5">
        {!messages.length ? (
          <div className="m-auto flex max-w-[440px] flex-col items-center gap-2.5 text-center text-[var(--text-muted)]">
            <span className="grid h-16 w-16 place-items-center rounded-[22px] bg-[linear-gradient(135deg,var(--brand),var(--success))] text-white"><Sparkles className="h-[30px] w-[30px]" /></span>
            <h2 className="text-[22px] font-semibold text-[var(--text-primary)]">Salom{firstName ? `, ${firstName}` : ""}!</h2>
            <p className="text-sm leading-relaxed">Xodimlar, davomat, maosh yoki smena grafigi haqida so‘rang. Yuqoridagi tezkor savollardan birini tanlashingiz mumkin.</p>
          </div>
        ) : messages.map((m) => {
          const u = m.role === "user";
          return (
            <div key={m.id} className={cn("oc-row flex max-w-[86%] gap-2.5", u && "flex-row-reverse self-end", !u && m.toolResults?.length && "w-full max-w-full sm:max-w-[86%]")}>
              <span className={cn("grid h-8 w-8 flex-shrink-0 place-items-center rounded-[11px] text-[11px] font-semibold", u ? "bg-[var(--brand)] text-white" : "bg-[var(--brand-soft)] text-[var(--brand-strong)]")}>
                {u ? getInitials(name) || "Siz" : <Bot className="h-4 w-4" />}
              </span>
              <div className="min-w-0 flex-1">
                {!!m.tools?.length && (
                  <div className="mb-1.5 flex flex-wrap gap-1.5">
                    {m.tools.map((t, i) => (
                      <span key={i} title={t.name} className="inline-flex h-6 items-center gap-[5px] rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-[9px] text-[11.5px] font-semibold text-[var(--text-muted)]">
                        {t.done ? <Check className="h-3 w-3 text-[var(--brand-strong)]" /> : <Loader2 className="h-3 w-3 animate-spin text-[var(--brand-strong)]" />}
                        {TOOL_LABEL[t.name] ?? t.name}
                      </span>
                    ))}
                  </div>
                )}
                <div className={cn("rounded-[18px] px-[15px] py-3 text-sm leading-relaxed", u ? "whitespace-pre-wrap rounded-br-md bg-[var(--brand)] text-white" : "agent-md rounded-bl-md bg-[var(--bg-soft)]")}>
                  {u ? m.content : m.content ? <div dangerouslySetInnerHTML={{ __html: md(m.content) }} /> : (
                    <div className="flex gap-1 px-0.5 py-1" aria-label="Javob tayyorlanmoqda">
                      {[0, 1, 2].map((i) => <i key={i} className="h-[7px] w-[7px] animate-bounce rounded-full bg-[var(--text-muted)]" style={{ animationDelay: `${i * 150}ms` }} />)}
                    </div>
                  )}
                </div>
                {m.toolResults?.map((tr, i) => <ToolResultCard key={i} toolName={tr.toolName} result={tr.result} />)}
                <div className={cn("mt-1 px-1 text-[10.5px] text-[var(--text-muted)]", u && "text-right")}>{m.time}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t border-[var(--border)] px-[18px] pb-3.5 pt-3">
        <div className="flex items-end gap-2 rounded-[18px] border-[1.5px] border-[var(--border)] py-1.5 pl-3.5 pr-1.5 transition-[border-color,box-shadow] focus-within:border-[var(--brand)] focus-within:shadow-[0_0_0_4px_var(--brand-soft)]">
          <textarea ref={taRef} value={input} rows={1} placeholder="Savol yozing yoki gapiring..." aria-label="Savol"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
            className="max-h-[140px] flex-1 resize-none border-0 bg-transparent py-[7px] text-sm leading-normal text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]" />
          <VoiceInput onTranscript={(t) => setInput((p) => (p ? `${p} ${t}` : t))} disabled={streaming} />
          <button type="button" onClick={() => send(input)} disabled={!input.trim() || streaming} aria-label="Yuborish"
            className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-[13px] bg-[var(--brand)] text-white transition-colors hover:brightness-95 disabled:opacity-40">
            {streaming ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : <ArrowUp className="h-[18px] w-[18px]" />}
          </button>
        </div>
        <p className="mt-2 text-center text-[10.5px] text-[var(--text-muted)]">Enter — yuborish · Shift+Enter — yangi qator</p>
      </div>
    </section>
  );
}
