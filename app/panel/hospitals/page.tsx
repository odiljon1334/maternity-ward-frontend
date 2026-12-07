/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { Ban, Building2, CircleCheck, Eye, Lock, Plus, Search, Settings2, Unlock, UserX, X } from "lucide-react";
import { hikvisionApi, hospitalsApi, usersApi } from "@/lib/api";
import { getStaffPricing } from "@/lib/pricing";
import { cn, getAvatarColor, getInitials } from "@/lib/utils";
import { matchesSearch } from "@/lib/search";
import { useAuthStore } from "@/stores/auth";
import { useConfirmation } from "@/components/ui";
import { TerminalModal } from "@/components/hospitals/TerminalModal";

type Plan = "start" | "biznes" | "korporativ" | "kelishiladi";
const PLAN_CLS: Record<Plan, string> = {
  start: "bg-[var(--bg-soft)] text-[var(--text-primary)]",
  biznes: "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
  korporativ: "bg-[var(--text-primary)] text-[var(--bg-card)]",
  kelishiladi: "bg-[var(--warning-soft)] text-[var(--warning-strong)]",
};
const planOf = (n: number): { plan: Plan; label: string } => {
  const p = getStaffPricing(n);
  return p.negotiated ? { plan: "kelishiladi", label: "Kelishiladi" } : { plan: p.plan, label: p.planLabel };
};
const LOGO_BG = ["oklch(52% .08 200)", "oklch(55% .08 165)", "oklch(60% .1 70)", "oklch(50% .07 250)", "oklch(56% .1 25)", "oklch(45% .04 245)"];
const HospLogo = ({ code }: { code: string }) => (
  <span className="grid h-[38px] w-[38px] flex-shrink-0 place-items-center rounded-[12px] text-xs font-bold text-white"
    style={{ background: LOGO_BG[Array.from(code || "?").reduce((a, c) => a + c.charCodeAt(0), 0) % LOGO_BG.length] }}>
    {(code || "?").split("-")[0].slice(0, 3)}
  </span>
);
const Ava = ({ name, size = 28 }: { name: string; size?: number }) => (
  <span className={cn("grid flex-shrink-0 place-items-center rounded-full font-semibold text-white", getAvatarColor(name))} style={{ width: size, height: size, fontSize: size * 0.36 }}>{getInitials(name)}</span>
);

export default function PanelHospitalsPage() {
  const qc = useQueryClient();
  const router = useRouter();
  const { confirm } = useConfirmation();
  const setSelectedHospital = useAuthStore((s) => s.setSelectedHospital);
  const [q, setQ] = useState("");
  const [fp, setFp] = useState<"" | Plan>("");
  const [fa, setFa] = useState("");
  const [st, setSt] = useState<"" | "on" | "off" | "un">("");
  const [assignFor, setAssignFor] = useState<any | null>(null);
  const [termFor, setTermFor] = useState<any | null>(null);

  const hospQ = useQuery({ queryKey: ["panel-hospitals"], queryFn: () => hospitalsApi.list() });
  const H: any[] = useMemo(() => (Array.isArray(hospQ.data) ? hospQ.data : []), [hospQ.data]);
  const aaQ = useQuery({ queryKey: ["panel-users", "ASSISTANT_ADMIN"], queryFn: () => usersApi.list({ role: "ASSISTANT_ADMIN", limit: 100 }) });
  const AA: any[] = (aaQ.data as any)?.data ?? [];
  // Har muassasa mas'ullari (muassasalar soni kichik — alohida so'rovlar maqbul)
  const asQ = useQueries({ queries: H.map((h) => ({ queryKey: ["hospital-assistants", h.id], queryFn: () => hospitalsApi.listAssistants(h.id), staleTime: 60_000 })) });
  const asOf = useMemo(() => new Map(H.map((h, i) => [h.id, ((asQ[i]?.data as any[]) ?? [])])), [H, asQ]);
  const termQ = useQuery({
    queryKey: ["terminals-all"],
    queryFn: () => hikvisionApi.getTerminals("all").then((r: any) => (Array.isArray(r.data) ? r.data : Array.isArray(r.data?.data) ? r.data.data : [])),
    staleTime: 60_000, refetchInterval: 60_000,
  });
  const termOf = useMemo(() => {
    const m = new Map<string, { all: number; on: number }>();
    ((termQ.data as any[]) ?? []).filter((t) => t.isActive !== false).forEach((t) => {
      const x = m.get(t.hospitalId) ?? { all: 0, on: 0 };
      x.all++; if (t.onlineStatus === "online") x.on++;
      m.set(t.hospitalId, x);
    });
    return m;
  }, [termQ.data]);

  const blocked = (h: any) => !!h.isBlocked || h.isActive === false;
  const assistantsLoaded = asQ.every((x) => !x.isLoading);
  const counts = { "": H.length, on: H.filter((h) => !blocked(h)).length, off: H.filter(blocked).length, un: assistantsLoaded ? H.filter((h) => !asOf.get(h.id)?.length).length : null };
  const list = H.filter((h) => {
    const aa = asOf.get(h.id) ?? [];
    return (!q || matchesSearch(q, [h.name, h.code, h.directorName]))
      && (!fp || planOf(h._count?.employees ?? 0).plan === fp)
      && (!fa || (fa === "-" ? !aa.length : aa.some((a: any) => a.id === fa)))
      && (st === "" || (st === "on" ? !blocked(h) : st === "off" ? blocked(h) : !aa.length));
  });

  const invAs = (id: string) => qc.invalidateQueries({ queryKey: ["hospital-assistants", id] });
  const assign = useMutation({
    mutationFn: ({ hid, uid, on }: { hid: string; uid: string; on: boolean }) => (on ? hospitalsApi.assignAssistant(hid, uid) : hospitalsApi.unassignAssistant(hid, uid)),
    onSuccess: (_r, v) => { invAs(v.hid); toast.success(v.on ? "Biriktirildi" : "Biriktirish bekor qilindi"); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Xatolik"),
  });
  const block = useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => (on ? hospitalsApi.block(id) : hospitalsApi.unblock(id)),
    onSuccess: (_r, v) => { qc.invalidateQueries({ queryKey: ["panel-hospitals"] }); qc.invalidateQueries({ queryKey: ["hospitals"] }); toast.success(v.on ? "Muassasa bloklandi" : "Muassasa faollashtirildi"); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Holat o‘zgarmadi"),
  });
  const toggleBlock = async (h: any) => {
    const on = !blocked(h);
    const ok = await confirm(on
      ? { title: "Muassasani bloklash", description: `«${h.name}» foydalanuvchilari (${h._count?.employees ?? 0} xodim) — direktor, adminlar, bo‘lim boshliqlari va xodimlar tizimdan darhol chiqariladi va kira olmaydi, Telegram xabarlari yuborilmaydi. Terminal orqali davomat yozilishda davom etadi. Ma’lumotlar o‘chirilmaydi.`, confirmLabel: "Bloklash", tone: "danger" }
      : { title: "Blokdan chiqarish", description: `«${h.name}» yana to‘liq ishlaydi: foydalanuvchilar tizimga kiradi, Telegram xabarlari qayta yuboriladi.`, confirmLabel: "Blokdan chiqarish" });
    if (ok) block.mutate({ id: h.id, on });
  };
  const view = (h: any) => { setSelectedHospital({ id: h.id, name: h.name, code: h.code }); router.push("/dashboard"); };

  return (
    <>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {([["", "Jami", Building2], ["on", "Faol", CircleCheck], ["off", "Bloklangan", Ban], ["un", "Mas‘ulsiz", UserX]] as const).map(([k, l, I], j) => (
          <button key={k} type="button" aria-pressed={st === k} onClick={() => setSt(k)} style={{ animationDelay: `${j * 40}ms` }}
            className={cn("card oc-row flex flex-col gap-2 px-4 py-3.5 text-left transition-[transform,box-shadow,border-color] hover:-translate-y-0.5 hover:shadow-lg",
              st === k && "!border-[var(--brand)] shadow-[0_0_0_3px_var(--brand-soft)]")}>
            <span className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-muted)]">{l}<I className="h-4 w-4" /></span>
            <b className="text-[26px] font-semibold leading-none tracking-[-.02em] tabular-nums">{hospQ.isLoading || counts[k] == null ? "—" : counts[k]}</b>
          </button>
        ))}
      </section>

      <section className="card oc-row flex flex-wrap items-center gap-2.5 px-3.5 py-3" style={{ animationDelay: "80ms" }}>
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nomi, kodi yoki direktor..." aria-label="Qidirish" className="input-field !pl-10" />
        </div>
        <select value={fp} onChange={(e) => setFp(e.target.value as any)} aria-label="Tarif" className="input-field !w-auto min-w-[150px]">
          <option value="">Barcha tariflar</option><option value="start">Start</option><option value="biznes">Biznes</option><option value="korporativ">Korporativ</option><option value="kelishiladi">Kelishiladi</option>
        </select>
        <select value={fa} onChange={(e) => setFa(e.target.value)} aria-label="Assistant Admin" className="input-field !w-auto min-w-[170px]">
          <option value="">Barcha mas’ullar</option><option value="-">Tayinlanmagan</option>
          {AA.map((a) => <option key={a.id} value={a.id}>{a.employee?.fullName ?? `@${a.username}`}</option>)}
        </select>
      </section>

      <section className="card oc-row overflow-hidden" style={{ animationDelay: "120ms" }}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-xs font-semibold text-[var(--text-muted)]">
                {["Muassasa", "Direktor", "Xodimlar", "Tarif", "Terminallar", "Mas‘ul Assistant Admin’lar", "Holat", ""].map((t, i) => (
                  <th key={i} className={cn("whitespace-nowrap px-[18px] py-3", i === 2 && "text-right")}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hospQ.isLoading ? [0, 1, 2, 3].map((i) => <tr key={i}><td colSpan={8} className="px-[18px] py-2"><div className="h-10 animate-pulse rounded-[10px] bg-[var(--bg-soft)]" /></td></tr>)
                : list.length ? list.map((h, i) => {
                  const b = blocked(h), emp = h._count?.employees ?? 0, pl = planOf(emp), t = termOf.get(h.id), aa = asOf.get(h.id) ?? [];
                  return (
                    <tr key={h.id} className="oc-row border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-soft)]" style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}>
                      <td className={cn("px-[18px] py-3", b && "opacity-60")}><div className="flex items-center gap-3"><HospLogo code={h.code} /><div className="min-w-0"><b className="block font-semibold">{h.name}</b><span className="font-mono text-xs text-[var(--text-muted)]">{h.code}</span></div></div></td>
                      <td className={cn("px-[18px] py-3", b && "opacity-60")}>{h.directorName ? <div className="flex items-center gap-2"><Ava name={h.directorName} /><span className="whitespace-nowrap">{h.directorName}</span></div> : <span className="text-[13px] text-[var(--text-muted)]">Tayinlanmagan</span>}</td>
                      <td className={cn("px-[18px] py-3 text-right font-semibold tabular-nums", b && "opacity-60")}>{emp}</td>
                      <td className={cn("px-[18px] py-3", b && "opacity-60")}><span className={cn("whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold", PLAN_CLS[pl.plan])}>{pl.label}</span></td>
                      <td className="px-[18px] py-3">
                        <button type="button" onClick={() => setTermFor(h)} aria-label="Terminallar"
                          className="inline-flex h-[30px] items-center gap-[7px] whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-[11px] text-[12.5px] font-semibold hover:border-[var(--brand)]">
                          <i className={cn("h-2 w-2 rounded-full", !t ? "bg-[var(--border-strong)]" : t.on < t.all ? "bg-[var(--danger)]" : "bg-[var(--success)]")} />
                          {t ? `${t.on}/${t.all} onlayn` : "Ulanmagan"}<Settings2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        </button>
                      </td>
                      <td className="px-[18px] py-3">
                        <div className="flex flex-wrap items-center gap-1">
                          {aa.map((a: any) => (
                            <span key={a.id} className="inline-flex items-center gap-[5px] rounded-full bg-[var(--brand-soft)] py-[3px] pl-[9px] pr-1 text-xs font-semibold text-[var(--brand-strong)]">
                              {a.employee?.fullName ?? `@${a.username}`}
                              <button type="button" aria-label="Olib tashlash" className="grid place-items-center rounded-full p-px opacity-60 hover:opacity-100"
                                onClick={() => void confirm({ title: "Biriktirishni bekor qilish", description: `${a.employee?.fullName ?? `@${a.username}`} endi «${h.name}» ma’lumotlarini ko‘rmaydi.`, confirmLabel: "Olib tashlash" })
                                  .then((ok) => ok && assign.mutate({ hid: h.id, uid: a.id, on: false }))}>
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                          <button type="button" onClick={() => setAssignFor(h)} className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--border)] px-[9px] py-[3px] text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--brand-strong)]">
                            <Plus className="h-3 w-3" />{aa.length ? "" : "Tayinlash"}
                          </button>
                        </div>
                      </td>
                      <td className="px-[18px] py-3"><span className={cn("whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11.5px] font-semibold", b ? "bg-[var(--danger-soft)] text-[var(--danger-strong)]" : "bg-[var(--success-soft)] text-[var(--success-strong)]")}>{b ? "Bloklangan" : "Faol"}</span></td>
                      <td className="whitespace-nowrap px-[18px] py-3">
                        <button type="button" onClick={() => view(h)} title="Tashkilot ko‘rinishida ochish" className="inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[12.5px] font-semibold text-[var(--brand-strong)] hover:bg-[var(--brand-soft)]"><Eye className="h-4 w-4 xl:hidden" /><span className="max-xl:hidden">Ko‘rish</span></button>
                        <button type="button" onClick={() => void toggleBlock(h)} disabled={block.isPending}
                          className={cn("inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[12.5px] font-semibold disabled:opacity-50", b ? "text-[var(--brand-strong)] hover:bg-[var(--brand-soft)]" : "text-[var(--warning-strong)] hover:bg-[var(--warning-soft)]")}>
                          {b ? <Unlock className="h-4 w-4 xl:hidden" /> : <Lock className="h-4 w-4 xl:hidden" />}<span className="max-xl:hidden">{b ? "Blokdan chiqarish" : "Bloklash"}</span>
                        </button>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr><td colSpan={8}><div className="flex flex-col items-center px-5 py-14 text-center text-[13px] text-[var(--text-muted)]"><Building2 className="mb-2 h-8 w-8 opacity-60" />Hech qanday muassasa topilmadi</div></td></tr>
                )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-[var(--border)] px-[18px] py-3 text-[13px] text-[var(--text-muted)]">{list.length} ta yozuv</div>
      </section>

      {assignFor && (
        <DialogPrimitive.Root open onOpenChange={(o) => !o && setAssignFor(null)}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="ui-dialog-backdrop" />
            <DialogPrimitive.Content className="ui-dialog-panel !flex !max-h-[88vh] !max-w-[460px] !flex-col !p-0">
              <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
                <div><DialogPrimitive.Title className="text-[17px] font-semibold">Assistant Admin biriktirish</DialogPrimitive.Title>
                  <DialogPrimitive.Description className="text-[12.5px] text-[var(--text-muted)]">{assignFor.name} · {assignFor.code}</DialogPrimitive.Description></div>
                <DialogPrimitive.Close aria-label="Yopish" className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]"><X className="h-4 w-4" /></DialogPrimitive.Close>
              </div>
              <div className="flex flex-col gap-2.5 overflow-y-auto px-5 py-4">
                <p className="text-[13px] text-[var(--text-muted)]">Assistant Admin faqat o‘ziga biriktirilgan muassasalarni ko‘radi va boshqaradi.</p>
                {AA.length ? AA.map((a) => {
                  const on = (asOf.get(assignFor.id) ?? []).some((x: any) => x.id === a.id);
                  const n = a.employee?.fullName ?? a.username;
                  const cnt = H.filter((h) => (asOf.get(h.id) ?? []).some((x: any) => x.id === a.id)).length;
                  return (
                    <label key={a.id} className="flex cursor-pointer items-center gap-3 rounded-[14px] border border-[var(--border)] p-3 hover:bg-[var(--bg-soft)]">
                      <input type="checkbox" checked={on} disabled={assign.isPending} onChange={(e) => assign.mutate({ hid: assignFor.id, uid: a.id, on: e.target.checked })} className="h-[18px] w-[18px] accent-[var(--brand)]" />
                      <Ava name={n} size={34} />
                      <div className="min-w-0"><b className="block truncate font-semibold">{n}</b><span className="text-[13px] text-[var(--text-muted)]">@{a.username} · {cnt} ta muassasa</span></div>
                    </label>
                  );
                }) : <p className="py-6 text-center text-[13px] text-[var(--text-muted)]">Assistant Admin hisobi yo‘q</p>}
              </div>
              <div className="border-t border-[var(--border)] px-5 py-3.5"><DialogPrimitive.Close className="btn-secondary w-full">Yopish</DialogPrimitive.Close></div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      )}
      <TerminalModal open={!!termFor} hospital={termFor} onClose={() => { setTermFor(null); qc.invalidateQueries({ queryKey: ["terminals-all"] }); }} />
    </>
  );
}
