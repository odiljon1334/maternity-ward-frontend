"use client";
import { useEffect, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { KeyRound, LayoutGrid, Search, ShieldCheck, SlidersHorizontal, Users } from "lucide-react";
import { usersApi } from "@/lib/api";
import { UserPermissionsModal, PERMISSION_GROUPS } from "@/components/panel/UserPermissionsModal";
import { Ava, Pager, Pill, ROLE } from "@/components/panel/ui";

type U = { id: string; username: string; role: string; status: string; hospital?: { name: string } | null; employee?: { fullName: string } | null };
const MANAGED = ["ASSISTANT_ADMIN", "ADMIN", "DIRECTOR", "DEPARTMENT_HEAD", "EMPLOYEE"];
const ALL = PERMISSION_GROUPS.flatMap((g) => g.items).length;
const LIMIT = 12;
const USTS: Record<string, [string, string]> = {
  ACTIVE: ["Faol", "bg-[var(--success-soft)] text-[var(--success-strong)]"], INACTIVE: ["Nofaol", "bg-[var(--bg-soft)] text-[var(--text-muted)]"], SUSPENDED: ["Bloklangan", "bg-[var(--danger-soft)] text-[var(--danger-strong)]"],
};

export default function PanelPermissionsPage() {
  const [qIn, setQIn] = useState("");
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<{ id: string; label: string } | null>(null);
  useEffect(() => { const t = setTimeout(() => { setQ(qIn.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [qIn]);
  // ?u=<id> — Foydalanuvchilar sahifasidan to'g'ridan ochish
  useEffect(() => { const u = new URLSearchParams(window.location.search).get("u"); if (u) setSel({ id: u, label: "" }); }, []);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["permissions-users", q, role, page],
    queryFn: () => usersApi.list({ search: q || undefined, role: role || undefined, page, limit: LIMIT }),
  });
  const users = ((data?.data ?? []) as U[]).filter((u) => MANAGED.includes(u.role));
  const meta = data?.meta ?? { total: 0, page: 1, totalPages: 1 };
  const counts = useQueries({ queries: users.map((u) => ({ queryKey: ["perm-count", u.id], queryFn: () => usersApi.getPermissions(u.id), staleTime: 60_000 })) });

  return (
    <>
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {([["Foydalanuvchilar", isLoading ? "—" : meta.total, Users], ["Boshqariladigan modullar", PERMISSION_GROUPS.length, LayoutGrid], ["Granular ruxsatlar", ALL, KeyRound]] as const).map(([l, v, I], j) => (
          <div key={l} className="card oc-row flex flex-col gap-2 px-4 py-3.5" style={{ animationDelay: `${j * 40}ms` }}>
            <span className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-muted)]">{l}<I className="h-4 w-4" /></span>
            <b className="text-[26px] font-semibold leading-none tracking-[-.02em] tabular-nums">{v}</b>
          </div>
        ))}
      </section>

      <section className="card oc-row flex flex-wrap items-center gap-2.5 px-3.5 py-3" style={{ animationDelay: "80ms" }}>
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input value={qIn} onChange={(e) => setQIn(e.target.value)} placeholder="Ism yoki login bo‘yicha qidirish..." aria-label="Qidirish" className="input-field !pl-10" />
        </div>
        <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} aria-label="Rol" className="input-field !w-auto">
          <option value="">Barcha boshqariladigan rollar</option>{MANAGED.map((r) => <option key={r} value={r}>{ROLE[r][0]}</option>)}
        </select>
      </section>

      <section className="card oc-row overflow-hidden" style={{ animationDelay: "120ms" }}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead><tr className="border-b border-[var(--border)] text-xs font-semibold text-[var(--text-muted)]">
              {["Foydalanuvchi", "Rol", "Muassasa", "Holat", "Berilgan ruxsatlar", "Amal"].map((t) => <th key={t} className="whitespace-nowrap px-[18px] py-3">{t}</th>)}
            </tr></thead>
            <tbody>
              {isLoading ? [0, 1, 2, 3].map((i) => <tr key={i}><td colSpan={6} className="px-[18px] py-2"><div className="h-10 animate-pulse rounded-[10px] bg-[var(--bg-soft)]" /></td></tr>)
                : isError ? <tr><td colSpan={6} className="px-5 py-12 text-center text-[13px] text-[var(--danger-strong)]">Yuklab bo‘lmadi. <button type="button" className="font-semibold underline" onClick={() => void refetch()}>Qayta urinish</button></td></tr>
                : users.length ? users.map((u, i) => {
                  const name = u.employee?.fullName || u.username, eff = (counts[i]?.data as { effective?: string[] } | undefined)?.effective?.length;
                  return (
                    <tr key={u.id} className="oc-row border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-soft)]" style={{ animationDelay: `${i * 22}ms` }}>
                      <td className="px-[18px] py-3"><div className="flex items-center gap-2.5"><Ava name={name} size={32} /><div className="min-w-0"><b className="block font-semibold">{name}</b><span className="font-mono text-xs text-[var(--text-muted)]">@{u.username}</span></div></div></td>
                      <td className="px-[18px] py-3"><Pill className={ROLE[u.role]?.[1]}>{ROLE[u.role]?.[0] ?? u.role}</Pill></td>
                      <td className="px-[18px] py-3">{u.hospital?.name ?? <span className="text-[13px] text-[var(--text-muted)]">Biriktirilgan muassasalar</span>}</td>
                      <td className="px-[18px] py-3"><Pill className={USTS[u.status]?.[1]}>{USTS[u.status]?.[0] ?? u.status}</Pill></td>
                      <td className="px-[18px] py-3">
                        <div className="flex max-w-[200px] items-center gap-2.5">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-soft)]"><i className="lv-grow block h-full rounded-full bg-[var(--brand)]" style={{ width: `${((eff ?? 0) / ALL) * 100}%` }} /></div>
                          <b className="font-semibold tabular-nums">{eff ?? "…"}/{ALL}</b>
                        </div>
                      </td>
                      <td className="px-[18px] py-3">
                        <button type="button" onClick={() => setSel({ id: u.id, label: name })} className="inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[12.5px] font-semibold text-[var(--brand-strong)] hover:bg-[var(--brand-soft)]">
                          <SlidersHorizontal className="h-4 w-4 xl:hidden" /><span className="max-xl:hidden">Sozlash</span>
                        </button>
                      </td>
                    </tr>
                  );
                }) : <tr><td colSpan={6}><div className="flex flex-col items-center px-5 py-14 text-center text-[13px] text-[var(--text-muted)]"><ShieldCheck className="mb-2 h-8 w-8 opacity-60" />Foydalanuvchi topilmadi</div></td></tr>}
            </tbody>
          </table>
        </div>
        <Pager page={page} pages={meta.totalPages || 1} total={meta.total} onGo={setPage} />
      </section>
      {sel && <UserPermissionsModal userId={sel.id} userLabel={sel.label} onClose={() => setSel(null)} />}
    </>
  );
}
