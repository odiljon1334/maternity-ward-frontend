/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { BadgeCheck, MailWarning, Search, ShieldCheck, UserPlus, Users as UsersIcon, X } from "lucide-react";
import { hospitalsApi, paymentsApi, usersApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useConfirmation } from "@/components/ui";
import { UserPermissionsModal } from "@/components/panel/UserPermissionsModal";
import { CopyVerifiedEmailsButton } from "@/components/users/UserEmail";
import { Ava, Pager, Pill, ROLE, fmtDT, relTime } from "@/components/panel/ui";

const LIMIT = 12;
const PLATFORM = ["SUPER_ADMIN", "MINISTRY"];
const ASSIGNABLE = ["ASSISTANT_ADMIN", "ADMIN", "DIRECTOR", "DEPARTMENT_HEAD", "EMPLOYEE"];
const RINFO: Record<string, string> = {
  ASSISTANT_ADMIN: "Faqat biriktirilgan muassasalar", ADMIN: "Muassasa sozlamalari va xodimlar",
  DIRECTOR: "Muassasani to‘liq boshqarish, tasdiqlash", DEPARTMENT_HEAD: "O‘z bo‘limi xodimlari", EMPLOYEE: "Shaxsiy kabinet, check-in",
};
const USTS: Record<string, [string, string]> = {
  ACTIVE: ["Faol", "bg-[var(--success-soft)] text-[var(--success-strong)]"],
  INACTIVE: ["Nofaol", "bg-[var(--bg-soft)] text-[var(--text-muted)]"],
  SUSPENDED: ["Bloklangan", "bg-[var(--danger-soft)] text-[var(--danger-strong)]"],
};

export default function PanelUsersPage() {
  const qc = useQueryClient();
  const { confirm } = useConfirmation();
  const [qIn, setQIn] = useState("");
  const [q, setQ] = useState("");
  const [hid, setHid] = useState("");
  const [status, setStatus] = useState("");
  const [ev, setEv] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [roleFor, setRoleFor] = useState<any | null>(null);
  const [pickRole, setPickRole] = useState("");
  const [perm, setPerm] = useState<{ id: string; label: string } | null>(null);
  useEffect(() => { const t = setTimeout(() => { setQ(qIn.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [qIn]);

  const filters = { search: q || undefined, role: role || undefined, status: status || undefined, emailVerified: ev || undefined, targetHospitalId: hid || undefined };
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["panel-users", filters, page], queryFn: () => usersApi.list({ ...filters, page, limit: LIMIT }) });
  const hospQ = useQuery({ queryKey: ["hospitals"], queryFn: () => hospitalsApi.list() });
  const statsQ = useQuery({ queryKey: ["panel-platform-stats", 8], queryFn: () => paymentsApi.platformStats(8), staleTime: 60_000 });
  const roleCnt = (r: string) => {
    const d: any[] = (statsQ.data as any)?.roleDistribution ?? [];
    return r ? Number(d.find((x) => x.role === r)?.count ?? 0) : d.reduce((s, x) => s + Number(x.count), 0);
  };
  const U: any[] = data?.data ?? [];
  const meta = data?.meta ?? { total: 0, page: 1, totalPages: 1 };

  const statusM = useMutation({
    mutationFn: ({ id, s }: { id: string; s: string }) => usersApi.updateStatus(id, s),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["panel-users"] }); toast.success("Status yangilandi"); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Xatolik yuz berdi"),
  });
  const roleM = useMutation({
    mutationFn: ({ id, r }: { id: string; r: string }) => usersApi.updateRole(id, r),
    onSuccess: (_d, v) => { qc.invalidateQueries({ queryKey: ["panel-users"] }); qc.invalidateQueries({ queryKey: ["panel-platform-stats"] }); toast.success(`Rol yangilandi: ${ROLE[v.r]?.[0] ?? v.r}`); setRoleFor(null); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Xatolik yuz berdi"),
  });
  const changeStatus = async (u: any, s: string) => {
    if (s === "SUSPENDED") {
      const ok = await confirm({ title: "Hisobni bloklash", description: `${u.employee?.fullName || u.username} tizimga kira olmaydi.`, confirmLabel: "Bloklash", tone: "danger" });
      if (!ok) return;
    }
    statusM.mutate({ id: u.id, s });
  };
  const sel = (on: boolean) => cn("flex items-center gap-1.5 rounded-full border px-[11px] py-1.5 text-xs font-semibold transition-colors",
    on ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-card)]" : "border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)]");

  return (
    <>
      <section className="card oc-row flex flex-wrap items-center gap-2.5 px-3.5 py-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input value={qIn} onChange={(e) => setQIn(e.target.value)} placeholder="Ism, login yoki email bo‘yicha qidirish..." aria-label="Qidirish" className="input-field !pl-10" />
        </div>
        <select value={hid} onChange={(e) => { setHid(e.target.value); setPage(1); }} aria-label="Muassasa" className="input-field !w-auto min-w-[170px] max-w-[240px]">
          <option value="">Barcha muassasalar</option>
          {((hospQ.data as any[]) ?? []).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
        </select>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status" className="input-field !w-auto">
          <option value="">Barcha statuslar</option>{Object.entries(USTS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}
        </select>
        <select value={ev} onChange={(e) => { setEv(e.target.value); setPage(1); }} aria-label="Email" className="input-field !w-auto">
          <option value="">Email: hammasi</option><option value="true">Tasdiqlangan</option><option value="false">Tasdiqlanmagan</option>
        </select>
        <Link href="/panel/users/new" className="btn-primary"><UserPlus className="h-4 w-4" />Yangi hisob</Link>
      </section>

      <section className="card oc-row flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5" style={{ animationDelay: "60ms" }}>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Rol bo‘yicha">
          {[["", "Barcha rollar"] as const, ...Object.entries(ROLE).map(([k, v]) => [k, v[0]] as const)].map(([k, l]) => (
            <button key={k} type="button" aria-pressed={role === k} onClick={() => { setRole(k); setPage(1); }} className={sel(role === k)}>
              {l}<em className="not-italic tabular-nums opacity-70">{statsQ.isLoading ? "…" : roleCnt(k)}</em>
            </button>
          ))}
        </div>
        <CopyVerifiedEmailsButton filters={{ search: filters.search, role: filters.role, status: filters.status }} />
      </section>

      <section className="card oc-row overflow-hidden" style={{ animationDelay: "100ms" }}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead><tr className="border-b border-[var(--border)] text-xs font-semibold text-[var(--text-muted)]">
              {["F.I.Sh / Login", "Rol", "Muassasa", "Email", "Oxirgi kirish", "Status", ""].map((t, i) => <th key={i} className="whitespace-nowrap px-[18px] py-3">{t}</th>)}
            </tr></thead>
            <tbody>
              {isLoading ? [0, 1, 2, 3, 4].map((i) => <tr key={i}><td colSpan={7} className="px-[18px] py-2"><div className="h-10 animate-pulse rounded-[10px] bg-[var(--bg-soft)]" /></td></tr>)
                : isError ? <tr><td colSpan={7} className="px-5 py-12 text-center text-[13px] text-[var(--danger-strong)]">Ma’lumotlarni yuklashda xatolik. <button type="button" className="font-semibold underline" onClick={() => void refetch()}>Qayta urinish</button></td></tr>
                : U.length ? U.map((u, i) => {
                  const plat = PLATFORM.includes(u.role), name = u.employee?.fullName || u.username, dim = u.status !== "ACTIVE";
                  const r = ROLE[u.role] ?? [u.role, ""];
                  return (
                    <tr key={u.id} className="oc-row border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-soft)]" style={{ animationDelay: `${i * 22}ms` }}>
                      <td className={cn("px-[18px] py-3", dim && "opacity-60")}><div className="flex items-center gap-2.5"><Ava name={name} /><div className="min-w-0"><b className="block font-semibold">{name}</b><span className="font-mono text-xs text-[var(--text-muted)]">@{u.username}</span></div></div></td>
                      <td className="px-[18px] py-3">
                        {plat ? <Pill className={r[1]}>{r[0]}</Pill> : (
                          <button type="button" aria-label="Rolni o‘zgartirish" onClick={() => { setRoleFor(u); setPickRole(u.role); }} className="rounded-full hover:shadow-[0_0_0_2px_var(--brand-soft)]">
                            <Pill className={r[1]}>{r[0]} ▾</Pill>
                          </button>
                        )}
                      </td>
                      <td className={cn("px-[18px] py-3", dim && "opacity-60")}>{u.hospital ? <><span className="font-medium">{u.hospital.name}</span><div className="font-mono text-xs text-[var(--text-muted)]">{u.hospital.code}</div></> : <span className="text-[13px] text-[var(--text-muted)]">Platforma</span>}</td>
                      <td className={cn("px-[18px] py-3", dim && "opacity-60")}>
                        {u.email ? (
                          <span className="inline-flex items-center gap-[5px] text-[12.5px]" title={u.emailVerifiedAt ? "Tasdiqlangan" : "Tasdiqlanmagan — parol tiklash ishlamaydi"}>
                            {u.emailVerifiedAt ? <BadgeCheck className="h-3.5 w-3.5 text-[var(--success)]" /> : <MailWarning className="h-3.5 w-3.5 text-[var(--warning)]" />}{u.email}
                          </span>
                        ) : <span className="text-[13px] text-[var(--text-muted)]">—</span>}
                      </td>
                      <td className="whitespace-nowrap px-[18px] py-3 text-[13px] text-[var(--text-muted)]" title={u.lastLoginAt ? fmtDT(u.lastLoginAt) : "Hech qachon"}>{u.lastLoginAt ? relTime(u.lastLoginAt) : "Hech qachon kirmagan"}</td>
                      <td className="px-[18px] py-3">
                        {plat ? <Pill className={USTS[u.status]?.[1]}>{USTS[u.status]?.[0] ?? u.status}</Pill> : (
                          <select value={u.status} disabled={statusM.isPending} aria-label={`${name} statusi`} onChange={(e) => void changeStatus(u, e.target.value)}
                            className={cn("cursor-pointer appearance-none rounded-full border-0 bg-[length:10px] bg-[right_9px_center] bg-no-repeat py-[5px] pl-[11px] pr-[26px] text-xs font-semibold",
                              "bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%2210%22%20height=%2210%22%20fill=%22none%22%20stroke=%22%23889%22%20stroke-width=%222%22%3E%3Cpath%20d=%22M2%203.5l3%203%203-3%22/%3E%3C/svg%3E')]", USTS[u.status]?.[1])}>
                            {Object.entries(USTS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}
                          </select>
                        )}
                      </td>
                      <td className="px-[18px] py-3">
                        {["ADMIN", "DEPARTMENT_HEAD", "ASSISTANT_ADMIN", "DIRECTOR"].includes(u.role) && (
                          <button type="button" onClick={() => setPerm({ id: u.id, label: name })} className="inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[12.5px] font-semibold text-[var(--brand-strong)] hover:bg-[var(--brand-soft)]">
                            <ShieldCheck className="h-4 w-4 xl:hidden" /><span className="max-xl:hidden">Ruxsatlar</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                }) : <tr><td colSpan={7}><div className="flex flex-col items-center px-5 py-14 text-center text-[13px] text-[var(--text-muted)]"><UsersIcon className="mb-2 h-8 w-8 opacity-60" />Hech qanday foydalanuvchi topilmadi</div></td></tr>}
            </tbody>
          </table>
        </div>
        <Pager page={page} pages={meta.totalPages || 1} total={meta.total} onGo={setPage} />
      </section>

      {roleFor && (
        <DialogPrimitive.Root open onOpenChange={(o) => !o && setRoleFor(null)}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="ui-dialog-backdrop" />
            <DialogPrimitive.Content className="ui-dialog-panel !flex !max-h-[88vh] !max-w-[440px] !flex-col !p-0">
              <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
                <div><DialogPrimitive.Title className="text-[17px] font-semibold">Rolni o‘zgartirish</DialogPrimitive.Title>
                  <DialogPrimitive.Description className="text-[12.5px] text-[var(--text-muted)]">{roleFor.employee?.fullName || roleFor.username}{roleFor.hospital ? ` · ${roleFor.hospital.name}` : ""}</DialogPrimitive.Description></div>
                <DialogPrimitive.Close aria-label="Yopish" className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]"><X className="h-4 w-4" /></DialogPrimitive.Close>
              </div>
              <div className="flex flex-col gap-2 overflow-y-auto px-5 py-4">
                {ASSIGNABLE.map((r) => (
                  <label key={r} className={cn("flex cursor-pointer items-center gap-3 rounded-[14px] border p-3 hover:bg-[var(--bg-soft)]", pickRole === r ? "border-[var(--brand)]" : "border-[var(--border)]")}>
                    <input type="radio" name="rr" checked={pickRole === r} onChange={() => setPickRole(r)} className="h-[18px] w-[18px] accent-[var(--brand)]" />
                    <div><b className="block font-semibold">{ROLE[r][0]}</b><span className="text-[13px] text-[var(--text-muted)]">{RINFO[r]}</span></div>
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2.5 border-t border-[var(--border)] px-5 py-3.5">
                <DialogPrimitive.Close className="btn-secondary">Bekor qilish</DialogPrimitive.Close>
                <button type="button" className="btn-primary" disabled={roleM.isPending || pickRole === roleFor.role} onClick={() => roleM.mutate({ id: roleFor.id, r: pickRole })}>{roleM.isPending ? "Saqlanmoqda..." : "Saqlash"}</button>
              </div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      )}
      {perm && <UserPermissionsModal userId={perm.id} userLabel={perm.label} onClose={() => setPerm(null)} />}
    </>
  );
}
