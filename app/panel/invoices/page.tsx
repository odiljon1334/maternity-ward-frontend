"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  CheckCircle2,
  FileText,
  Plus,
  Search,
  Send,
  Settings2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  billingInvoicesApi,
  type BillingHospital,
  type BillingInvoice,
  type BillingInvoiceStatus,
} from "@/lib/api";
import { formatMoney } from "@/lib/utils";
import { ANNUAL_MULTIPLIER } from "@/lib/pricing";

type ApiError = { response?: { data?: { message?: string | string[] } } };
const errMsg = (e: unknown, fallback: string) => {
  const m = (e as ApiError)?.response?.data?.message;
  return (Array.isArray(m) ? m[0] : m) || fallback;
};

const STATUS: Record<BillingInvoiceStatus, { label: string; cls: string }> = {
  DRAFT: { label: "Qoralama", cls: "badge-gray" },
  SENT: { label: "Yuborildi", cls: "badge-blue" },
  PAID: { label: "To'landi", cls: "badge-green" },
  CANCELLED: { label: "Bekor qilindi", cls: "badge-red" },
};

const TG_STATUS = {
  OPEN: { label: "Kutilmoqda", cls: "badge-yellow" },
  PAID: { label: "To'landi", cls: "badge-green" },
  EXPIRED: { label: "Muddati o'tdi", cls: "badge-gray" },
} as const;

const MONTHS = [
  "yanvar", "fevral", "mart", "aprel", "may", "iyun",
  "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr",
];
const periodLabel = (p: string) => {
  const [y, m] = p.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};
const coverage = (start: string, months: number) => {
  if (months === 1) return periodLabel(start);
  const [y, m] = start.split("-").map(Number);
  const end = new Date(y, m - 1 + months - 1, 1);
  return `${periodLabel(start)} — ${MONTHS[end.getMonth()]} ${end.getFullYear()}`;
};
const fmtDate = (v: string) =>
  new Intl.DateTimeFormat("uz-UZ", { timeZone: "Asia/Tashkent", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(v));

type Tab = "bank" | "telegram" | "prices";

export default function PanelInvoicesPage() {
  const [tab, setTab] = useState<Tab>("bank");
  const [createFor, setCreateFor] = useState<string | null>(null); // hospitalId yoki "" (tanlanmagan)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[10px] font-semibold tracking-wider text-indigo-500">MOLIYAVIY BOSHQARUV</div>
          <h1 className="mt-1 text-[26px] font-semibold tracking-tight text-[var(--text-primary)]">Hisob-varaqlar</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Bank o&apos;tkazmasi uchun hisob-varaq yarating, PDF&apos;ni bosh vrachga Telegram orqali yuboring va to&apos;lovni belgilang.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/panel/rekvizitlar" className="btn-secondary inline-flex items-center gap-2">
            <Settings2 className="h-4 w-4" /> Rekvizitlar
          </Link>
          <button className="btn-primary inline-flex items-center gap-2" onClick={() => setCreateFor("")}>
            <Plus className="h-4 w-4" /> Yangi hisob-varaq
          </button>
        </div>
      </div>

      <div role="tablist" className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-1 text-sm">
        {([
          ["bank", "Bank hisob-varaqlari"],
          ["telegram", "Telegram invoyslar"],
          ["prices", "Muassasa narxlari"],
        ] as const).map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`rounded-lg px-3.5 py-1.5 transition-colors ${
              tab === k ? "bg-indigo-600 text-white" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "bank" && <BankInvoices />}
      {tab === "telegram" && <TelegramInvoices />}
      {tab === "prices" && <HospitalPrices onCreate={(id) => setCreateFor(id)} />}

      {createFor !== null && (
        <CreateInvoiceDialog initialHospitalId={createFor} onClose={() => setCreateFor(null)} />
      )}
    </div>
  );
}

function BankInvoices() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [paying, setPaying] = useState<BillingInvoice | null>(null);

  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["billing-invoices", status],
    queryFn: () => billingInvoicesApi.list({ status: status || undefined }),
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? data.filter((i) => `${i.number} ${i.hospital.name} ${i.hospital.code}`.toLowerCase().includes(q)) : data;
  }, [data, search]);

  const totals = useMemo(() => {
    const sum = (s: BillingInvoiceStatus[]) =>
      data.filter((i) => s.includes(i.status)).reduce((a, i) => a + Number(i.amount), 0);
    return { open: sum(["DRAFT", "SENT"]), paid: sum(["PAID"]) };
  }, [data]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["billing-invoices"] });
    qc.invalidateQueries({ queryKey: ["payments"] });
  };

  const send = useMutation({
    mutationFn: (id: string) => billingInvoicesApi.send(id),
    onSuccess: (r: { delivered?: number }) => {
      refresh();
      toast.success(`Telegram orqali yuborildi${r?.delivered ? ` (${r.delivered} ta qabul qiluvchi)` : ""}`);
    },
    onError: (e) => toast.error(errMsg(e, "Yuborib bo'lmadi")),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => billingInvoicesApi.cancel(id),
    onSuccess: () => {
      refresh();
      toast.success("Hisob-varaq bekor qilindi");
    },
    onError: (e) => toast.error(errMsg(e, "Bekor qilib bo'lmadi")),
  });

  const pdf = (inv: BillingInvoice) =>
    billingInvoicesApi.openPdf(inv).catch((e) => toast.error(errMsg(e, "PDF'ni ochib bo'lmadi")));

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Hisob-varaqlar" value={String(data.length)} />
        <Stat label="To'lanishi kutilmoqda" value={formatMoney(totals.open)} tone="text-amber-500" />
        <Stat label="To'langan" value={formatMoney(totals.paid)} tone="text-emerald-500" />
      </div>

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Raqam yoki muassasa..." className="input-field !pl-9" />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-field !w-auto" aria-label="Holat">
          <option value="">Barcha holatlar</option>
          {Object.entries(STATUS).map(([v, s]) => (
            <option key={v} value={v}>{s.label}</option>
          ))}
        </select>
      </div>

      <div className="card overflow-hidden">
        {isLoading ? (
          <Empty text="Yuklanmoqda..." />
        ) : isError ? (
          <Empty text="Hisob-varaqlarni yuklab bo'lmadi" error />
        ) : rows.length === 0 ? (
          <Empty text="Hisob-varaqlar hali yo'q" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-left text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="px-5 py-3">Raqam</th>
                  <th className="px-5 py-3">Muassasa</th>
                  <th className="px-5 py-3">Davr</th>
                  <th className="px-5 py-3 text-right">Summa</th>
                  <th className="px-5 py-3">Muddat</th>
                  <th className="px-5 py-3">Holat</th>
                  <th className="px-5 py-3 text-right">Amallar</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((inv) => {
                  const open = inv.status === "DRAFT" || inv.status === "SENT";
                  const overdue = open && new Date(inv.dueDate) < new Date();
                  return (
                    <tr key={inv.id} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-hover)]">
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono text-[13px] text-[var(--text-primary)]">{inv.number}</td>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[var(--text-primary)]">{inv.hospital.name}</div>
                        <div className="text-xs text-[var(--text-muted)]">{inv.employeeCount} xodim · {inv.hospital.code}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[var(--text-muted)]">
                        <div className="text-[var(--text-primary)]">{coverage(inv.startPeriod, inv.months)}</div>
                        <div>{inv.months} oy{inv.months === 12 ? " · 2 oy bepul" : ""}</div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right font-semibold text-[var(--text-primary)]">{formatMoney(inv.amount)}</td>
                      <td className={`px-5 py-3.5 text-xs ${overdue ? "text-red-500" : "text-[var(--text-muted)]"}`}>
                        {inv.status === "PAID" && inv.paidAt ? `To'landi: ${fmtDate(inv.paidAt)}` : fmtDate(inv.dueDate)}
                        {overdue && <div>muddati o&apos;tgan</div>}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={STATUS[inv.status].cls}>{STATUS[inv.status].label}</span>
                        {inv.sentAt && inv.status === "SENT" && (
                          <div className="mt-1 text-[11px] text-[var(--text-muted)]">{fmtDate(inv.sentAt)}</div>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-1.5">
                          <IconBtn label="PDF" onClick={() => pdf(inv)} icon={FileText} />
                          {open && (
                            <>
                              <IconBtn
                                label="Telegram'ga yuborish"
                                icon={Send}
                                disabled={send.isPending}
                                onClick={() => send.mutate(inv.id)}
                              />
                              <IconBtn label="To'landi" icon={CheckCircle2} tone="text-emerald-500" onClick={() => setPaying(inv)} />
                              <IconBtn
                                label="Bekor qilish"
                                icon={Ban}
                                tone="text-red-500"
                                disabled={cancel.isPending}
                                onClick={() => {
                                  if (confirm(`${inv.number} hisob-varaqni bekor qilasizmi?`)) cancel.mutate(inv.id);
                                }}
                              />
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {paying && <MarkPaidDialog inv={paying} onClose={() => setPaying(null)} onDone={refresh} />}
    </>
  );
}

function MarkPaidDialog({ inv, onClose, onDone }: { inv: BillingInvoice; onClose: () => void; onDone: () => void }) {
  const [paidAt, setPaidAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [payerName, setPayerName] = useState("");
  const m = useMutation({
    mutationFn: () =>
      billingInvoicesApi.markPaid(inv.id, {
        paidAt: new Date(`${paidAt}T12:00:00`).toISOString(),
        payerName: payerName.trim() || undefined,
      }),
    onSuccess: () => {
      onDone();
      toast.success("To'lov yozildi — muassasa obunasi yangilandi");
      onClose();
    },
    onError: (e) => toast.error(errMsg(e, "To'lovni yozib bo'lmadi")),
  });
  return (
    <Dialog title={`${inv.number} — to'lov`} onClose={onClose}>
      <p className="text-sm text-[var(--text-muted)]">
        <b className="text-[var(--text-primary)]">{inv.hospital.name}</b> · {formatMoney(inv.amount)} ·{" "}
        {coverage(inv.startPeriod, inv.months)}. To&apos;lov &quot;To&apos;lovlar&quot; bo&apos;limiga avtomatik yoziladi.
      </p>
      <label className="ui-label mt-4 block" htmlFor="paid-at">Bank o&apos;tkazmasi sanasi</label>
      <input id="paid-at" type="date" className="input-field" value={paidAt} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setPaidAt(e.target.value)} />
      <label className="ui-label mt-3 block" htmlFor="payer">To&apos;lovchi (ixtiyoriy)</label>
      <input id="payer" className="input-field" value={payerName} onChange={(e) => setPayerName(e.target.value)} placeholder="Masalan: Sharq Tekstil MChJ" maxLength={150} />
      <div className="mt-5 flex gap-2">
        <button className="btn-secondary flex-1" onClick={onClose}>Bekor</button>
        <button className="btn-primary flex-1" disabled={m.isPending || !paidAt} onClick={() => m.mutate()}>
          {m.isPending ? "Saqlanmoqda..." : "To'landi deb belgilash"}
        </button>
      </div>
    </Dialog>
  );
}

function CreateInvoiceDialog({ initialHospitalId, onClose }: { initialHospitalId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: hospitals = [], isLoading } = useQuery({ queryKey: ["billing-hospitals"], queryFn: billingInvoicesApi.hospitals });
  const [hospitalId, setHospitalId] = useState(initialHospitalId);
  const [months, setMonths] = useState(1);
  const [unit, setUnit] = useState<string>("");
  const [startPeriod, setStartPeriod] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");

  const h = hospitals.find((x) => x.id === hospitalId);
  const suggested = h?.customMonthlyPrice ?? h?.suggestedMonthly ?? null;
  const unitNum = unit ? Number(unit.replace(/\s/g, "")) : suggested ?? 0;
  const total = Math.round(unitNum * (months === 12 ? ANNUAL_MULTIPLIER : months));
  const needsPrice = !!h && h.negotiated && h.customMonthlyPrice == null && !unit;

  const m = useMutation({
    mutationFn: () =>
      billingInvoicesApi.create({
        hospitalId,
        months,
        // Ekranda ko'rsatilgan narx aynan yuboriladi (backend o'z hisobi bilan farq qilmasin)
        unitPrice: unitNum,
        startPeriod: startPeriod || undefined,
        dueDate: dueDate ? new Date(`${dueDate}T23:59:00`).toISOString() : undefined,
        note: note.trim() || undefined,
      }),
    onSuccess: (inv) => {
      qc.invalidateQueries({ queryKey: ["billing-invoices"] });
      toast.success(`${inv.number} yaratildi`);
      billingInvoicesApi.openPdf(inv).catch(() => undefined);
      onClose();
    },
    onError: (e) => toast.error(errMsg(e, "Hisob-varaq yaratib bo'lmadi")),
  });

  return (
    <Dialog title="Yangi hisob-varaq" onClose={onClose}>
      <label className="ui-label block" htmlFor="inv-h">Muassasa</label>
      <select id="inv-h" className="input-field" value={hospitalId} onChange={(e) => { setHospitalId(e.target.value); setUnit(""); }} disabled={isLoading}>
        <option value="">{isLoading ? "Yuklanmoqda..." : "Tanlang"}</option>
        {hospitals.map((x) => (
          <option key={x.id} value={x.id}>{x.name} · {x.employeeCount} xodim</option>
        ))}
      </select>
      {h && (
        <div className="mt-2 rounded-xl bg-[var(--bg-hover)] px-3 py-2 text-xs text-[var(--text-muted)]">
          {h.employeeCount} faol xodim ·{" "}
          {h.customMonthlyPrice != null
            ? `kelishilgan narx ${formatMoney(h.customMonthlyPrice)}/oy`
            : h.negotiated
              ? "50 dan ortiq xodim — narx kelishiladi, oylik narxni kiriting"
              : `standart narx ${formatMoney(h.suggestedMonthly)}/oy`}
          {" · "}
          {h.telegramRecipients
            ? `Telegram: ${h.telegramRecipients} ta qabul qiluvchi`
            : "Telegram ulanmagan — PDF'ni qo'lda yuborasiz"}
        </div>
      )}

      <span className="ui-label mt-4 block">Muddat</span>
      <div className="grid grid-cols-4 gap-2" role="group" aria-label="Muddat">
        {[1, 3, 6, 12].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={months === n}
            onClick={() => setMonths(n)}
            className={`rounded-xl border px-2 py-2 text-sm transition-colors ${
              months === n ? "border-indigo-500 bg-indigo-500/10 text-[var(--text-primary)]" : "border-[var(--border)] text-[var(--text-muted)]"
            }`}
          >
            {n} oy
            {n === 12 && <span className="block text-[10px] text-emerald-500">2 oy bepul</span>}
          </button>
        ))}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="ui-label block" htmlFor="inv-unit">Oylik narx, so&apos;m</label>
          <input id="inv-unit" className="input-field" inputMode="numeric" value={unit} placeholder={suggested ? String(suggested) : "Masalan: 1200000"} onChange={(e) => setUnit(e.target.value.replace(/[^\d]/g, ""))} />
        </div>
        <div>
          <label className="ui-label block" htmlFor="inv-start">Boshlanish oyi</label>
          <input id="inv-start" type="month" className="input-field" value={startPeriod} onChange={(e) => setStartPeriod(e.target.value)} />
          <p className="ui-help mt-1">Bo&apos;sh — to&apos;lanmagan birinchi oy</p>
        </div>
        <div>
          <label className="ui-label block" htmlFor="inv-due">To&apos;lov muddati</label>
          <input id="inv-due" type="date" className="input-field" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          <p className="ui-help mt-1">Bo&apos;sh — rekvizitlardagi kun soni</p>
        </div>
        <div>
          <label className="ui-label block" htmlFor="inv-note">Izoh (PDF&apos;da)</label>
          <input id="inv-note" className="input-field" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-xl border border-[var(--border)] px-4 py-3">
        <span className="text-sm text-[var(--text-muted)]">Jami</span>
        <span className="text-lg font-semibold text-[var(--text-primary)]">{needsPrice ? "—" : formatMoney(total)}</span>
      </div>

      <div className="mt-5 flex gap-2">
        <button className="btn-secondary flex-1" onClick={onClose}>Bekor</button>
        <button className="btn-primary flex-1" disabled={!hospitalId || needsPrice || total <= 0 || m.isPending} onClick={() => m.mutate()}>
          {m.isPending ? "Yaratilmoqda..." : "Yaratish va PDF"}
        </button>
      </div>
    </Dialog>
  );
}

function HospitalPrices({ onCreate }: { onCreate: (hospitalId: string) => void }) {
  const qc = useQueryClient();
  const { data = [], isLoading, isError } = useQuery({ queryKey: ["billing-hospitals"], queryFn: billingInvoicesApi.hospitals });
  const [editing, setEditing] = useState<Record<string, string>>({});

  const save = useMutation({
    mutationFn: ({ id, price }: { id: string; price: number | null }) => billingInvoicesApi.setHospitalPrice(id, price),
    onSuccess: (_r, v) => {
      qc.invalidateQueries({ queryKey: ["billing-hospitals"] });
      setEditing((s) => {
        const next = { ...s };
        delete next[v.id];
        return next;
      });
      toast.success(v.price == null ? "Standart narxga qaytarildi" : "Kelishilgan narx saqlandi");
    },
    onError: (e) => toast.error(errMsg(e, "Narxni saqlab bo'lmadi")),
  });

  const row = (h: BillingHospital) => {
    const draft = editing[h.id];
    return (
      <tr key={h.id} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-hover)]">
        <td className="px-5 py-3.5">
          <div className="font-medium text-[var(--text-primary)]">{h.name}</div>
          <div className="text-xs text-[var(--text-muted)]">{h.code}</div>
        </td>
        <td className="px-5 py-3.5 text-[var(--text-primary)]">{h.employeeCount}</td>
        <td className="px-5 py-3.5 text-xs">
          {h.customMonthlyPrice != null ? (
            <span className="badge-purple">Kelishilgan: {formatMoney(h.customMonthlyPrice)}</span>
          ) : h.negotiated ? (
            <span className="badge-yellow">Narx belgilanmagan</span>
          ) : (
            <span className="badge-gray">Standart: {formatMoney(h.suggestedMonthly)}</span>
          )}
        </td>
        <td className="px-5 py-3.5">
          <div className="flex items-center gap-2">
            <input
              aria-label={`${h.name} kelishilgan oylik narxi`}
              className="input-field w-40"
              inputMode="numeric"
              placeholder={h.customMonthlyPrice != null ? String(h.customMonthlyPrice) : "so'm / oy"}
              value={draft ?? ""}
              onChange={(e) => setEditing((s) => ({ ...s, [h.id]: e.target.value.replace(/[^\d]/g, "") }))}
            />
            <button
              className="btn-primary px-3 py-2 text-xs"
              disabled={!draft || Number(draft) < 1000 || save.isPending}
              onClick={() => save.mutate({ id: h.id, price: Number(draft) })}
            >
              Saqlash
            </button>
            {h.customMonthlyPrice != null && (
              <button className="btn-ghost px-2 py-2 text-xs" disabled={save.isPending} onClick={() => save.mutate({ id: h.id, price: null })}>
                Standartga qaytarish
              </button>
            )}
          </div>
        </td>
        <td className="px-5 py-3.5 text-xs text-[var(--text-muted)]">
          {h.telegramRecipients ? `${h.telegramRecipients} ta` : "ulanmagan"}
        </td>
        <td className="px-5 py-3.5 text-right">
          <button className="btn-secondary px-3 py-2 text-xs" onClick={() => onCreate(h.id)}>Hisob-varaq</button>
        </td>
      </tr>
    );
  };

  return (
    <div className="card overflow-hidden">
      <p className="border-b border-[var(--border)] px-5 py-3 text-xs text-[var(--text-muted)]">
        1–50 xodim — standart 600 000 so&apos;m/oy. 50 dan ortiq xodimli muassasa uchun kelishilgan oylik narxni shu yerda belgilang: qarzdorlik, Telegram to&apos;lov va hisob-varaqlar shu narx bo&apos;yicha hisoblanadi.
      </p>
      {isLoading ? (
        <Empty text="Yuklanmoqda..." />
      ) : isError ? (
        <Empty text="Muassasalarni yuklab bo'lmadi" error />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                <th className="px-5 py-3">Muassasa</th>
                <th className="px-5 py-3">Xodimlar</th>
                <th className="px-5 py-3">Joriy narx</th>
                <th className="px-5 py-3">Kelishilgan narx</th>
                <th className="px-5 py-3">Telegram</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>{data.map(row)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function TelegramInvoices() {
  const { data = [], isLoading, isError } = useQuery({ queryKey: ["billing-telegram"], queryFn: billingInvoicesApi.telegram });
  return (
    <div className="card overflow-hidden">
      <p className="border-b border-[var(--border)] px-5 py-3 text-xs text-[var(--text-muted)]">
        Bosh vrachlar Telegram bot orqali karta bilan to&apos;lash uchun so&apos;ragan invoyslar. To&apos;langanlari &quot;To&apos;lovlar&quot;ga avtomatik yoziladi.
      </p>
      {isLoading ? (
        <Empty text="Yuklanmoqda..." />
      ) : isError ? (
        <Empty text="Invoyslarni yuklab bo'lmadi" error />
      ) : data.length === 0 ? (
        <Empty text="Telegram invoyslari hali yo'q" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                <th className="px-5 py-3">Muassasa</th>
                <th className="px-5 py-3">Davr</th>
                <th className="px-5 py-3 text-right">Summa</th>
                <th className="px-5 py-3">Yaratildi</th>
                <th className="px-5 py-3">Holat</th>
              </tr>
            </thead>
            <tbody>
              {data.map((i) => (
                <tr key={i.id} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-hover)]">
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-[var(--text-primary)]">{i.hospital.name}</div>
                    <div className="text-xs text-[var(--text-muted)]">{i.employeeCount} xodim</div>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-[var(--text-primary)]">{coverage(i.startPeriod, i.months)}</td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-right font-semibold text-[var(--text-primary)]">{formatMoney(i.amount)}</td>
                  <td className="px-5 py-3.5 text-xs text-[var(--text-muted)]">{fmtDate(i.createdAt)}</td>
                  <td className="px-5 py-3.5">
                    <span className={TG_STATUS[i.status].cls}>{TG_STATUS[i.status].label}</span>
                    {i.paidAt && <div className="mt-1 text-[11px] text-[var(--text-muted)]">{fmtDate(i.paidAt)}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, tone = "text-[var(--text-primary)]" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="card p-4">
      <div className={`text-xl font-semibold ${tone}`}>{value}</div>
      <div className="mt-0.5 text-xs text-[var(--text-muted)]">{label}</div>
    </div>
  );
}

function Empty({ text, error }: { text: string; error?: boolean }) {
  return <div className={`p-10 text-center text-sm ${error ? "text-red-500" : "text-[var(--text-muted)]"}`}>{text}</div>;
}

function IconBtn({
  label,
  icon: Icon,
  onClick,
  disabled,
  tone = "text-[var(--text-muted)]",
}: {
  label: string;
  icon: typeof FileText;
  onClick: () => void;
  disabled?: boolean;
  tone?: string;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-lg border border-[var(--border)] p-2 hover:bg-[var(--bg-hover)] disabled:opacity-40 ${tone}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <>
      <div className="ui-dialog-backdrop" onClick={onClose} />
      <div className="ui-dialog-panel" role="dialog" aria-modal="true" aria-label={title}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
          <button className="btn-ghost p-1.5" onClick={onClose} aria-label="Yopish">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </>
  );
}
