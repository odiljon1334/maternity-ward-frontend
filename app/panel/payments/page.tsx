/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { AlertTriangle, CalendarCheck, Check, CircleCheck, Hourglass, Pencil, Plus, Search, Target, X } from "lucide-react";
import { paymentsApi } from "@/lib/api";
import { getStaffPricing } from "@/lib/pricing";
import { cn, groupThousands } from "@/lib/utils";
import { Pill, fmtDT } from "@/components/panel/ui";

const OY = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];
const n = (v: any) => Number(v || 0);
const money = (v: number) => `${groupThousands(Math.round(v))} so‘m`;
const mshort = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2).replace(".", ",")} mlrd` : v >= 1e6 ? `${(v / 1e6).toFixed(1).replace(".", ",")} mln` : v >= 1e3 ? `${Math.round(v / 1e3)} ming` : String(Math.round(v)));
const perFull = (p: string) => (p ? `${OY[+p.slice(5) - 1]} ${p.slice(0, 4)}` : "—");
const perLabel = (p: string) => OY[+p.slice(5) - 1].slice(0, 3) + (p.slice(5) === "01" ? ` ${p.slice(2, 4)}` : "");
const addP = (p: string, k: number) => { const [y, m] = p.split("-").map(Number); const i = y * 12 + m - 1 + k; return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`; };
const cover = (p: string, k: number) => (k <= 1 ? perFull(p) : `${perFull(p)} – ${perFull(addP(p, k - 1))}`);
const num = (s: string) => Number(String(s).replace(/\D/g, "")) || 0;
const ST: Record<string, [string, string, string]> = {
  PAID: ["To‘langan", "bg-[var(--success-soft)] text-[var(--success-strong)]", "var(--success)"],
  PENDING: ["Kutilmoqda", "bg-[var(--warning-soft)] text-[var(--warning-strong)]", "var(--warning)"],
  OVERDUE: ["Muddati o‘tgan", "bg-[var(--danger-soft)] text-[var(--danger-strong)]", "var(--danger)"],
  SETUP: ["Sozlanmoqda", "bg-[var(--bg-soft)] text-[var(--text-muted)]", "var(--border-strong)"],
};
const PLAN_CLS: Record<string, string> = {
  start: "bg-[var(--bg-soft)] text-[var(--text-primary)]", biznes: "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
  korporativ: "bg-[var(--text-primary)] text-[var(--bg-card)]", kelishiladi: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
};
const TYPE: Record<string, string> = { MONTHLY: "Oylik", ANNUAL: "Yillik", OTHER: "Boshqa" };
const LOGO_BG = ["oklch(52% .08 200)", "oklch(55% .08 165)", "oklch(60% .1 70)", "oklch(50% .07 250)", "oklch(56% .1 25)", "oklch(45% .04 245)"];
const HospLogo = ({ code }: { code: string }) => (
  <span className="grid h-[38px] w-[38px] flex-shrink-0 place-items-center rounded-[12px] text-xs font-bold text-white"
    style={{ background: LOGO_BG[Array.from(code || "?").reduce((a, c) => a + c.charCodeAt(0), 0) % LOGO_BG.length] }}>{(code || "?").split("-")[0].slice(0, 3)}</span>
);
const planOf = (emp: number) => { const p = getStaffPricing(emp); return { plan: p.negotiated ? "kelishiladi" : p.plan, label: p.negotiated ? "Kelishiladi" : p.planLabel, annual: p.negotiated ? null : p.annualTotal }; };
const Bar = ({ pct, warn }: { pct: number; warn?: boolean }) => (
  <div className="h-[5px] overflow-hidden rounded-full bg-[var(--bg-soft)]"><i className={cn("lv-grow block h-full rounded-full", warn ? "bg-[var(--warning)]" : "bg-[var(--success)]")} style={{ width: `${Math.min(100, pct)}%` }} /></div>
);

function Modal({ title, sub, onClose, children, footer, wide }: { title: string; sub?: string; onClose: () => void; children: React.ReactNode; footer: React.ReactNode; wide?: boolean }) {
  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ui-dialog-backdrop" />
        <DialogPrimitive.Content className={cn("ui-dialog-panel !flex !max-h-[92vh] !flex-col !p-0", wide ? "!max-w-[600px]" : "!max-w-[440px]")}>
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
            <div><DialogPrimitive.Title className="text-[17px] font-semibold">{title}</DialogPrimitive.Title>{sub && <DialogPrimitive.Description className="text-[12.5px] text-[var(--text-muted)]">{sub}</DialogPrimitive.Description>}</div>
            <DialogPrimitive.Close aria-label="Yopish" className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]"><X className="h-4 w-4" /></DialogPrimitive.Close>
          </div>
          <div className="flex flex-col gap-3.5 overflow-y-auto px-5 py-4">{children}</div>
          <div className="grid grid-cols-2 gap-2.5 border-t border-[var(--border)] px-5 py-3.5">{footer}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function AddPayment({ items, debtors, pre, onClose }: { items: any[]; debtors: Map<string, any>; pre: { hid?: string; period?: string }; onClose: () => void }) {
  const qc = useQueryClient();
  const [hid, setHid] = useState(pre.hid ?? "");
  const [type, setType] = useState<"MONTHLY" | "ANNUAL" | "OTHER">("MONTHLY");
  const [amount, setAmount] = useState("");
  const [period, setPeriod] = useState(pre.period ?? "");
  const [payer, setPayer] = useState("");
  const [note, setNote] = useState("");
  const [errs, setErrs] = useState<Record<string, boolean>>({});
  const h = items.find((x) => x.id === hid);
  const d = debtors.get(hid);
  const exp = n(h?.expectedAmount), pl = h ? planOf(n(h.employeeCount)) : null;
  const oldest = d?.monthly?.find((m: any) => m.status !== "PAID")?.period ?? h?.period ?? "";
  useEffect(() => { if (!h) return; setAmount(type === "MONTHLY" ? groupThousands(exp) : type === "ANNUAL" && pl?.annual ? groupThousands(pl.annual) : ""); }, [hid, type]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = period || oldest;
  const k = type === "ANNUAL" ? 12 : type === "MONTHLY" ? 1 : exp ? Math.floor(num(amount) / exp) : 0;
  const m = useMutation({
    mutationFn: () => paymentsApi.create({ hospitalId: hid, payerName: payer.trim(), amount: num(amount), type, period: period || undefined, note: note.trim() || undefined }),
    onSuccess: (r: any) => {
      ["payments-overview", "payments-list", "panel-debtors", "panel-platform-stats"].forEach((key) => qc.invalidateQueries({ queryKey: [key] }));
      toast.success(r?.period ? `To‘lov qo‘shildi — ${cover(r.period, n(r.months) || 1)}` : "To‘lov qo‘shildi");
      onClose();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Xatolik"),
  });
  const submit = () => {
    const e = { hid: !hid, amount: !num(amount), payer: !payer.trim() };
    setErrs(e);
    if (!Object.values(e).some(Boolean)) m.mutate();
  };
  const bad = (x: boolean) => cn("input-field", x && "!border-[var(--danger)]");
  return (
    <Modal wide title="To‘lov qo‘shish" sub="Naqd yoki bank o‘tkazmasi — qo‘lda qayd etish" onClose={onClose}
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Bekor qilish</button><button type="button" className="btn-primary" disabled={m.isPending} onClick={submit}><Check className="h-4 w-4" />{m.isPending ? "Saqlanmoqda..." : "Saqlash"}</button></>}>
      <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Muassasa
        <select value={hid} onChange={(e) => setHid(e.target.value)} className={cn(bad(!!errs.hid), "font-normal")}>
          <option value="">Tanlang...</option>{items.filter((x) => n(x.expectedAmount) > 0).map((x) => <option key={x.id} value={x.id}>{x.name} ({x.code})</option>)}
        </select>
        {errs.hid && <span className="text-xs font-normal text-[var(--danger-strong)]">Muassasani tanlang</span>}
      </label>
      {h && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-[14px] border border-[var(--border)] px-4 py-3 text-[13px]">
          {[["Faol xodimlar · tarif", `${h.employeeCount} · ${pl?.label}`], ["Oylik kutilgan", money(exp)], ["Eng eski to‘lanmagan oy", perFull(oldest)], ["Muddati o‘tgan qarz", n(d?.totalDebt) ? money(n(d.totalDebt)) : "Yo‘q"]].map(([l, v], i) => (
            <div key={l}><small className="block text-xs text-[var(--text-muted)]">{l}</small><b className={cn("font-semibold tabular-nums", i === 3 && n(d?.totalDebt) && "text-[var(--danger-strong)]")}>{v}</b></div>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <span className="text-[12.5px] font-semibold">To‘lov turi</span>
        <div className="grid grid-cols-3 gap-2" role="radiogroup">
          {([["MONTHLY", "Oylik", h ? money(exp) : ""], ["ANNUAL", "Yillik (12 oy)", h ? (pl?.annual ? `${mshort(pl.annual)} · 2 oy bepul` : "Kelishiladi") : ""], ["OTHER", "Boshqa", "Erkin summa"]] as const).map(([v, l, s]) => (
            <button key={v} type="button" role="radio" aria-checked={type === v} onClick={() => setType(v)}
              className={cn("rounded-[14px] border px-3 py-2.5 text-left transition-colors", type === v ? "border-[var(--brand)] bg-[var(--brand-soft)]" : "border-[var(--border)] hover:bg-[var(--bg-soft)]")}>
              <b className="block text-[13px] font-semibold">{l}</b><small className="block truncate text-[11.5px] text-[var(--text-muted)]">{s}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Summa, so‘m
          <input inputMode="numeric" value={amount} onChange={(e) => setAmount(num(e.target.value) ? groupThousands(num(e.target.value)) : "")} placeholder="599 000" className={cn(bad(!!errs.amount), "font-normal tabular-nums")} />
          {errs.amount && <span className="text-xs font-normal text-[var(--danger-strong)]">Summani kiriting</span>}
        </label>
        <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Qaysi oydan <span className="font-normal text-[var(--text-muted)]">(ixtiyoriy)</span>
          <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} className="input-field font-normal" />
        </label>
      </div>
      {h && start && (
        <div className="flex gap-2 rounded-[14px] bg-[var(--brand-soft)] px-3.5 py-3 text-[13px] text-[var(--brand-strong)]">
          <CalendarCheck className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span>{k ? <><b>{cover(start, k)}</b> qoplanadi{period ? "" : " · avtomatik: eng eski to‘lanmagan oydan"}</> : <>Summa bir oylik to‘lovdan kam — qisman to‘lov sifatida <b>{perFull(start)}</b>ga yoziladi</>}</span>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">To‘lovchi
          <input value={payer} onChange={(e) => setPayer(e.target.value)} placeholder="Aziza Karimova" className={cn(bad(!!errs.payer), "font-normal")} />
          {errs.payer && <span className="text-xs font-normal text-[var(--danger-strong)]">To‘lovchi ismini kiriting</span>}
        </label>
        <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Izoh <span className="font-normal text-[var(--text-muted)]">(ixtiyoriy)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ixtiyoriy izoh..." className="input-field font-normal" />
        </label>
      </div>
    </Modal>
  );
}

function EditPayment({ p, onClose }: { p: any; onClose: () => void }) {
  const qc = useQueryClient();
  const [amount, setAmount] = useState(groupThousands(n(p.amount)));
  const [note, setNote] = useState(p.note ?? "");
  const m = useMutation({
    mutationFn: () => paymentsApi.update(p.id, { amount: num(amount), note: note.trim() }),
    onSuccess: () => { ["payments-overview", "payments-list", "panel-debtors"].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); toast.success("To‘lov yangilandi"); onClose(); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Xatolik"),
  });
  return (
    <Modal title="To‘lovni tahrirlash" sub={`${p.hospital?.name ?? ""} · ${p.payerName}`} onClose={onClose}
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Bekor qilish</button><button type="button" className="btn-primary" disabled={m.isPending || !num(amount)} onClick={() => m.mutate()}>{m.isPending ? "Saqlanmoqda..." : "Saqlash"}</button></>}>
      <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Summa, so‘m
        <input inputMode="numeric" value={amount} onChange={(e) => setAmount(num(e.target.value) ? groupThousands(num(e.target.value)) : "")} className="input-field font-normal tabular-nums" />
      </label>
      <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Izoh
        <input value={note} onChange={(e) => setNote(e.target.value)} className="input-field font-normal" />
      </label>
      <p className="text-xs text-[var(--text-muted)]">To‘lovlar o‘chirilmaydi — xato bo‘lsa summasini tuzating.</p>
    </Modal>
  );
}

export default function PanelPaymentsPage() {
  const [tab, setTab] = useState<"cur" | "mx" | "hist">("cur");
  const [months, setMonths] = useState(6);
  const [qIn, setQIn] = useState("");
  const q = qIn.trim().toLowerCase();
  const [add, setAdd] = useState<{ hid?: string; period?: string } | null>(null);
  const [edit, setEdit] = useState<any | null>(null);
  const ovQ = useQuery({ queryKey: ["payments-overview"], queryFn: () => paymentsApi.overview() });
  const dQ = useQuery({ queryKey: ["panel-debtors", 12], queryFn: () => paymentsApi.debtors(12) });
  const hQ = useQuery({ queryKey: ["payments-list", null], queryFn: () => paymentsApi.list({ limit: 100 }), enabled: tab === "hist" });
  const OV: any[] = useMemo(() => (Array.isArray(ovQ.data) ? ovQ.data : []), [ovQ.data]);
  const D: any[] = useMemo(() => (Array.isArray(dQ.data) ? dQ.data : []), [dQ.data]);
  const dById = useMemo(() => new Map(D.map((x) => [x.id, x])), [D]);
  const match = (h: any) => !q || `${h.name} ${h.code}`.toLowerCase().includes(q);
  const statusOf = (h: any) => (n(h.expectedAmount) === 0 ? "SETUP" : h.status);
  const billable = OV.filter((h) => n(h.expectedAmount) > 0);
  const exp = billable.reduce((s, h) => s + n(h.expectedAmount), 0);
  const paid = billable.reduce((s, h) => s + (h.status === "PAID" ? n(h.expectedAmount) : n(h.paidAmount)), 0);
  const pend = billable.filter((h) => h.status === "PENDING");
  const debt = D.filter((h) => n(h.totalDebt) > 0);
  const period = OV[0]?.period ?? "";
  const ORD: Record<string, number> = { OVERDUE: 0, PENDING: 1, PAID: 2, SETUP: 3 };
  const cur = OV.filter(match).sort((a, b) => ORD[statusOf(a)] - ORD[statusOf(b)] || n(b.remainingAmount) - n(a.remainingAmount));
  const mx = D.filter((h) => n(h.expectedAmountPerMonth) > 0 && match(h)).map((h) => {
    const ms = (h.monthly ?? []).slice(-months);
    let c = 0; for (let i = ms.length - 1; i >= 0 && ms[i].status !== "PAID"; i--) c++;
    return { h, ms, c, debt: ms.filter((x: any) => x.status === "OVERDUE").reduce((s: number, x: any) => s + n(x.remainingAmount), 0) };
  }).sort((a, b) => b.c - a.c || b.debt - a.debt);
  const periods = mx[0]?.ms.map((x: any) => x.period) ?? [];
  const hist: any[] = ((hQ.data as any[]) ?? []).filter((p) => !q || `${p.hospital?.name} ${p.hospital?.code} ${p.payerName}`.toLowerCase().includes(q));

  const K = [
    { l: "Jami kutilgan", v: exp, I: Target, ic: "bg-[var(--bg-soft)] text-[var(--text-primary)]", ft: `${billable.length} ta muassasa` },
    { l: "To‘langan", v: paid, I: CircleCheck, ic: "bg-[var(--success-soft)] text-[var(--success-strong)]", ft: `${exp ? Math.round((paid / exp) * 100) : 0}% yig‘ildi`, bar: exp ? (paid / exp) * 100 : 0 },
    { l: "Kutilayotgan", v: pend.reduce((s, h) => s + n(h.remainingAmount), 0), I: Hourglass, ic: "bg-[var(--warning-soft)] text-[var(--warning-strong)]", ft: `${pend.length} ta muassasa` },
    { l: "Qarzdor", v: debt.reduce((s, h) => s + n(h.totalDebt), 0), I: AlertTriangle, ic: "bg-[var(--danger-soft)] text-[var(--danger-strong)]", ft: `${debt.length} ta muassasa · muddati o‘tgan` },
  ];
  const tabBtn = (on: boolean) => cn("h-8 rounded-[10px] px-3 text-[13px] font-semibold transition-colors", on ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-card" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]");
  const loading = ovQ.isLoading || dQ.isLoading;

  return (
    <>
      <p className="-mt-2 text-[13px] text-[var(--text-muted)]">Joriy davr: {perFull(period)}</p>
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {K.map((k, i) => (
          <div key={k.l} className="card oc-row flex flex-col gap-1.5 px-[18px] py-4" style={{ animationDelay: `${i * 40}ms` }}>
            <div className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-muted)]">{k.l}<span className={cn("grid h-8 w-8 place-items-center rounded-[10px]", k.ic)}><k.I className="h-4 w-4" /></span></div>
            <div className="truncate text-[22px] font-semibold tracking-[-.02em] tabular-nums">{loading ? "—" : `${mshort(k.v)} so‘m`}</div>
            {k.bar != null && <Bar pct={k.bar} />}
            <div className="text-xs text-[var(--text-muted)]">{k.ft}</div>
          </div>
        ))}
      </section>

      <section className="card oc-row flex flex-wrap items-center gap-2.5 px-3.5 py-3" style={{ animationDelay: "80ms" }}>
        <div className="flex gap-1 rounded-[14px] bg-[var(--bg-soft)] p-1" role="tablist">
          {([["cur", "Joriy oy"], ["mx", "Qarzdorlik matritsasi"], ["hist", "To‘lovlar tarixi"]] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={tabBtn(tab === k)}>{l}</button>)}
        </div>
        {tab === "mx" && (
          <div className="flex gap-1 rounded-[14px] bg-[var(--bg-soft)] p-1" role="group" aria-label="Davr">
            {[3, 6, 12].map((m) => <button key={m} type="button" aria-pressed={months === m} onClick={() => setMonths(m)} className={tabBtn(months === m)}>{m} oy</button>)}
          </div>
        )}
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input value={qIn} onChange={(e) => setQIn(e.target.value)} placeholder="Muassasa nomi yoki kodi..." aria-label="Qidirish" className="input-field !pl-10" />
        </div>
        <button type="button" className="btn-primary" onClick={() => setAdd({})}><Plus className="h-4 w-4" />To‘lov qo‘shish</button>
      </section>

      {tab === "cur" && (
        <section className="card oc-row overflow-hidden" style={{ animationDelay: "120ms" }}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead><tr className="border-b border-[var(--border)] text-xs font-semibold text-[var(--text-muted)]">
                {["Muassasa", "Xodimlar", "Kutilgan", "To‘langan", "Qolgan", "Holat", ""].map((t, i) => <th key={i} className={cn("whitespace-nowrap px-[18px] py-3", i >= 1 && i <= 4 && "text-right")}>{t}</th>)}
              </tr></thead>
              <tbody>
                {ovQ.isLoading ? [0, 1, 2, 3].map((i) => <tr key={i}><td colSpan={7} className="px-[18px] py-2"><div className="h-10 animate-pulse rounded-[10px] bg-[var(--bg-soft)]" /></td></tr>)
                  : cur.length ? cur.map((h, i) => {
                    const st = statusOf(h), e = n(h.expectedAmount), pd = h.status === "PAID" ? e : n(h.paidAmount), pl = planOf(n(h.employeeCount)), unpaid = n(dById.get(h.id)?.consecutiveUnpaidMonths);
                    return (
                      <tr key={h.id} className="oc-row border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-soft)]" style={{ animationDelay: `${Math.min(i, 12) * 22}ms` }}>
                        <td className="px-[18px] py-3"><div className="flex items-center gap-3"><HospLogo code={h.code} /><div className="min-w-0"><b className="block font-semibold">{h.name}</b>
                          <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]"><Pill className={cn("!px-[7px] !py-px !text-[10.5px]", PLAN_CLS[pl.plan])}>{pl.label}</Pill>{h.prepaid ? "· oldindan to‘langan" : ""}</span></div></div></td>
                        <td className="px-[18px] py-3 text-right font-semibold tabular-nums">{n(h.employeeCount)}</td>
                        <td className="px-[18px] py-3 text-right font-semibold tabular-nums">{e ? money(e) : "—"}</td>
                        <td className="px-[18px] py-3 text-right"><span className="font-semibold tabular-nums">{pd ? money(pd) : "—"}</span>{e > 0 && <div className="ml-auto mt-[5px] w-[110px]"><Bar pct={(pd / e) * 100} warn={pd < e} /></div>}</td>
                        <td className={cn("px-[18px] py-3 text-right tabular-nums", n(h.remainingAmount) && st !== "PAID" ? "font-semibold text-[var(--danger-strong)]" : "text-[13px] text-[var(--text-muted)]")}>{n(h.remainingAmount) && st !== "PAID" ? money(n(h.remainingAmount)) : "—"}</td>
                        <td className="px-[18px] py-3"><Pill className={ST[st][1]}>{ST[st][0]}</Pill>{unpaid > 1 && <span title="Ketma-ket to‘lanmagan oylar" className="ml-1.5 inline-grid h-[22px] min-w-[22px] place-items-center rounded-full bg-[var(--danger)] px-1.5 text-[11px] font-bold text-white">{unpaid}</span>}</td>
                        <td className="px-[18px] py-3">{e > 0 && st !== "PAID" && <button type="button" onClick={() => setAdd({ hid: h.id })} className="inline-flex items-center gap-1 rounded-[9px] px-2.5 py-1.5 text-[12.5px] font-semibold text-[var(--brand-strong)] hover:bg-[var(--brand-soft)]"><Plus className="h-4 w-4" />To‘lov</button>}</td>
                      </tr>
                    );
                  }) : <tr><td colSpan={7} className="px-5 py-14 text-center text-[13px] text-[var(--text-muted)]">Muassasa topilmadi</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "mx" && (
        <section className="card oc-row overflow-hidden" style={{ animationDelay: "120ms" }}>
          <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-2 pt-5">
            <div><h3 className="text-[15px] font-semibold">Ko‘p oylik qarzdorlik</h3><p className="mt-0.5 text-xs text-[var(--text-muted)]">Qarz faqat muddati o‘tgan oylardan hisoblanadi; joriy oy hali muddatida</p></div>
            <div className="flex gap-3.5 text-xs text-[var(--text-muted)]">{(["PAID", "PENDING", "OVERDUE"] as const).map((s) => <span key={s} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: ST[s][2] }} />{ST[s][0]}</span>)}</div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead><tr className="border-y border-[var(--border)] text-xs font-semibold text-[var(--text-muted)]">
                <th className="px-[18px] py-3">Muassasa</th>{periods.map((p: string) => <th key={p} className="px-1 py-3 text-center">{perLabel(p)}</th>)}<th className="px-3 py-3 text-center">Ketma-ket</th><th className="px-[18px] py-3 text-right">Jami qarz</th>
              </tr></thead>
              <tbody>
                {dQ.isLoading ? <tr><td colSpan={periods.length + 3} className="px-[18px] py-3"><div className="h-24 animate-pulse rounded-[10px] bg-[var(--bg-soft)]" /></td></tr>
                  : mx.map(({ h, ms, c, debt: dd }, i) => (
                    <tr key={h.id} className="oc-row border-b border-[var(--border)] last:border-0" style={{ animationDelay: `${i * 20}ms` }}>
                      <td className="px-[18px] py-2.5"><div className="flex items-center gap-3"><HospLogo code={h.code} /><div className="min-w-0"><b className="block max-w-[230px] truncate font-semibold">{h.name}</b><span className="font-mono text-xs text-[var(--text-muted)]">{money(n(h.expectedAmountPerMonth))}/oy</span></div></div></td>
                      {ms.map((m: any) => (
                        <td key={m.period} className="px-1 py-2.5 text-center">
                          <button type="button" disabled={m.status === "PAID"} onClick={() => setAdd({ hid: h.id, period: m.period })}
                            title={`${perFull(m.period)}: ${ST[m.status]?.[0]}${m.prepaid ? " · yillik to‘lovdan" : ""}\nKutilgan: ${money(n(m.expectedAmount))}\nTo‘langan: ${money(n(m.paidAmount))}${m.status !== "PAID" ? "\nBosing — to‘lov qo‘shish" : ""}`}
                            className={cn("h-7 w-9 rounded-[8px] transition-transform hover:scale-110 disabled:cursor-default disabled:hover:scale-100", m.prepaid && "ring-2 ring-inset ring-white/50")} style={{ background: ST[m.status]?.[2] }} />
                        </td>
                      ))}
                      <td className="px-3 py-2.5 text-center"><span className={cn("inline-grid h-[22px] min-w-[22px] place-items-center rounded-full px-1.5 text-[11px] font-bold", c > 1 ? "bg-[var(--danger)] text-white" : c ? "bg-[var(--warning-soft)] text-[var(--warning-strong)]" : "bg-[var(--success-soft)] text-[var(--success-strong)]")}>{c}</span></td>
                      <td className={cn("px-[18px] py-2.5 text-right tabular-nums", dd ? "font-semibold text-[var(--danger-strong)]" : "text-[13px] text-[var(--text-muted)]")}>{dd ? money(dd) : "—"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "hist" && (
        <section className="card oc-row overflow-hidden" style={{ animationDelay: "120ms" }}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead><tr className="border-b border-[var(--border)] text-xs font-semibold text-[var(--text-muted)]">
                {["Sana", "Muassasa", "To‘lovchi", "Turi", "Qoplagan davr", "Summa", ""].map((t, i) => <th key={i} className={cn("whitespace-nowrap px-[18px] py-3", i === 5 && "text-right")}>{t}</th>)}
              </tr></thead>
              <tbody>
                {hQ.isLoading ? [0, 1, 2].map((i) => <tr key={i}><td colSpan={7} className="px-[18px] py-2"><div className="h-10 animate-pulse rounded-[10px] bg-[var(--bg-soft)]" /></td></tr>)
                  : hist.length ? hist.map((p) => (
                    <tr key={p.id} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-soft)]">
                      <td className="whitespace-nowrap px-[18px] py-3 text-[13px] text-[var(--text-muted)]">{fmtDT(p.paidAt ?? p.createdAt)}</td>
                      <td className="px-[18px] py-3"><b className="font-semibold">{p.hospital?.name ?? "—"}</b><div className="font-mono text-xs text-[var(--text-muted)]">{p.hospital?.code}</div></td>
                      <td className="px-[18px] py-3">{p.payerName}{p.telegramPaymentId && <span className="ml-1.5 text-xs text-[var(--text-muted)]">· Telegram</span>}{p.note && <div className="max-w-[220px] truncate text-xs text-[var(--text-muted)]" title={p.note}>{p.note}</div>}</td>
                      <td className="px-[18px] py-3"><Pill className="bg-[var(--bg-soft)] text-[var(--text-primary)]">{TYPE[p.type] ?? p.type}</Pill></td>
                      <td className="whitespace-nowrap px-[18px] py-3 text-[13px]">{p.period ? cover(p.period, n(p.months) || 1) : "—"}</td>
                      <td className="whitespace-nowrap px-[18px] py-3 text-right font-semibold tabular-nums">{money(n(p.amount))}</td>
                      <td className="px-[18px] py-3"><button type="button" onClick={() => setEdit(p)} aria-label="Tahrirlash" className="grid h-8 w-8 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"><Pencil className="h-4 w-4" /></button></td>
                    </tr>
                  )) : <tr><td colSpan={7} className="px-5 py-14 text-center text-[13px] text-[var(--text-muted)]">To‘lovlar yo‘q</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {add && <AddPayment items={OV} debtors={dById} pre={add} onClose={() => setAdd(null)} />}
      {edit && <EditPayment p={edit} onClose={() => setEdit(null)} />}
    </>
  );
}
