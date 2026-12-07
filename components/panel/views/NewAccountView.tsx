"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, AtSign, Briefcase, Building2, Check, Eye, EyeOff, ShieldCheck, UserPlus, UserRound, UsersRound, WandSparkles, X } from "lucide-react";
import { authApi, employeesApi, hospitalsApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Ava, Pill, ROLE } from "@/components/panel/ui";

type Role = "ASSISTANT_ADMIN" | "MINISTRY" | "ADMIN" | "DIRECTOR" | "DEPARTMENT_HEAD" | "EMPLOYEE";
const RC: Record<Role, { l: string; d: string; I: React.ElementType; p: [string, boolean][]; ph: string }> = {
  ASSISTANT_ADMIN: { l: "Yordamchi Admin", d: "Tizimni boshqarish uchun keng huquqlar", I: ShieldCheck, ph: "sardor_aa",
    p: [["Muassasalarni boshqarish", true], ["Xodimlarni boshqarish", true], ["Grafik va davomatni ko‘rish", true], ["To‘lov qo‘shish", true], ["Bildirishnomalar yuborish", true], ["To‘lovni tahrirlash / o‘chirish", false]] },
  MINISTRY: { l: "Vazirlik Kuzatuvchisi", d: "Faqat ko‘rish — hech narsa o‘zgartira olmaydi", I: Eye, ph: "toshkent_ministry",
    p: [["Barcha muassasalar statistikasi", true], ["Davomat hisobotlari", true], ["Maosh xulosasi", true], ["Kelmagan xodimlar ro‘yxati", true], ["Ma’lumot o‘zgartirish", false], ["Xodim / muassasa qo‘shish", false]] },
  ADMIN: { l: "Muassasa Admini", d: "Faqat biriktirilgan muassasani boshqaradi", I: Building2, ph: "muassasa_admin",
    p: [["Faqat tanlangan muassasani ko‘rish", true], ["Xodim, grafik va davomatni boshqarish", true], ["Hisobot va maosh bilan ishlash", true], ["Boshqa muassasalarni ko‘rish", false]] },
  DIRECTOR: { l: "Direktor", d: "O‘z muassasasidagi barcha amallar va tasdiqlar", I: Briefcase, ph: "direktor",
    p: [["Muassasadagi barcha boshqaruv amallari", true], ["Grafikni yaratish, saqlash va tasdiqlash", true], ["Davomat va maoshni boshqarish", true], ["Boshqa muassasalarni ko‘rish", false]] },
  DEPARTMENT_HEAD: { l: "Bo‘lim boshlig‘i", d: "Biriktirilgan xodim va uning bo‘limi doirasida", I: UsersRound, ph: "bolim_boshligi",
    p: [["O‘z bo‘limi xodimlarini ko‘rish", true], ["Bo‘lim grafik va davomatini ko‘rish", true], ["Boshqa bo‘limlarni boshqarish", false]] },
  EMPLOYEE: { l: "Xodim", d: "Mavjud xodim kartasiga login biriktiriladi", I: UserRound, ph: "xodim_1042",
    p: [["Shaxsiy grafik va davomatni ko‘rish", true], ["Mobil ilovada check-in qilish", true], ["Boshqa xodimlar ma’lumotini ko‘rish", false]] },
};
const TENANT: Role[] = ["ADMIN", "DIRECTOR", "DEPARTMENT_HEAD", "EMPLOYEE"];
const EMP_REQ: Role[] = ["DEPARTMENT_HEAD", "EMPLOYEE"];
const score = (p: string) => (p.length < 6 ? (p ? 1 : 0) : 1 + Number(p.length >= 10) + Number(/[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p)) + Number(/[^A-Za-z0-9]/.test(p)));
const SL = ["", "Juda kuchsiz", "Kuchsiz", "Yaxshi", "Kuchli"];
const SC = ["", "bg-[var(--danger)]", "bg-[var(--warning)]", "bg-[var(--brand)]", "bg-[var(--success)]"];

// Ichki komponent sifatida e'lon qilinsa har render'da qayta yaratilib, input fokusini yo'qotadi — tashqarida
const Sec = ({ n, t, d, children, delay }: { n: number; t: string; d: string; children: React.ReactNode; delay: number }) => (
  <section className="card oc-row flex flex-col gap-4 p-5" style={{ animationDelay: `${delay}ms` }}>
    <div><h3 className="text-[15px] font-semibold">{n}. {t}</h3><p className="mt-0.5 text-xs text-[var(--text-muted)]">{d}</p></div>{children}
  </section>
);
const Err = ({ m }: { m?: string }) => (m ? <span className="text-xs font-normal text-[var(--danger-strong)]">{m}</span> : null);

function Pw({ id, value, onChange, show, setShow, bad }: { id: string; value: string; onChange: (v: string) => void; show: boolean; setShow: (v: boolean) => void; bad?: boolean }) {
  return (
    <div className="relative">
      <input id={id} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} placeholder="••••••••" autoComplete="new-password" className={cn("input-field !pr-11", bad && "!border-[var(--danger)]")} />
      <button type="button" onClick={() => setShow(!show)} aria-label="Parolni ko‘rsatish" className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-[9px] text-[var(--text-muted)] hover:text-[var(--text-primary)]">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
    </div>
  );
}

// backHref — orqaga havola va yaratilgandan keyingi manzil (panel: /panel/users); berilmasa forma tozalanadi
export function NewAccountView({ backHref = "/panel/users" }: { backHref?: string | null } = {}) {
  const router = useRouter();
  const [role, setRole] = useState<Role>("ASSISTANT_ADMIN");
  const [hid, setHid] = useState("");
  const [eid, setEid] = useState("");
  const [u, setU] = useState("");
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const ten = TENANT.includes(role), req = EMP_REQ.includes(role);

  const hospQ = useQuery({ queryKey: ["hospitals"], queryFn: () => hospitalsApi.list(), enabled: ten });
  const empQ = useQuery({ queryKey: ["register-employees", hid], queryFn: () => employeesApi.list({ targetHospitalId: hid, employeeStatus: "ACTIVE", limit: 500 }), enabled: ten && !!hid });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const emps: any[] = useMemo(() => ((empQ.data as any)?.data ?? []), [empQ.data]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const hosp = ((hospQ.data as any[]) ?? []).find((h) => h.id === hid);
  const emp = emps.find((e) => e.id === eid);
  const s = score(p1);
  const clr = (k: string) => setErrs((x) => ({ ...x, [k]: "" }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {
      u: !u ? "Login kiritish shart" : u.length < 3 ? "Kamida 3 belgi" : !/^[a-z0-9_.]+$/.test(u) ? "Faqat kichik harf, raqam, _ va ." : "",
      h: ten && !hid ? "Muassasani tanlang" : "",
      e: ten && req && !eid ? "Bu rol mavjud xodimga biriktirilishi shart" : "",
      p1: p1.length >= 6 ? "" : "Kamida 6 ta belgi",
      p2: p2 && p2 === p1 ? "" : "Parollar mos kelmaydi",
    };
    setErrs(er);
    if (Object.values(er).some(Boolean)) return;
    setBusy(true);
    try {
      await authApi.register({ username: u, password: p1, role, ...(ten && { hospitalId: hid }), ...(eid && { employeeId: eid }) });
      toast.success(`"${u}" (${RC[role].l}) yaratildi!`);
      if (backHref) router.push(backHref);
      else { setU(""); setP1(""); setP2(""); setEid(""); setShow(false); }
    } catch (err) {
      const m = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      if (/login|username|band|mavjud/i.test(String(m))) setErrs((x) => ({ ...x, u: String(m) }));
      toast.error(m || "Xatolik yuz berdi");
    } finally {
      setBusy(false);
    }
  };
  const gen = () => {
    const a = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const p = Array.from(crypto.getRandomValues(new Uint32Array(12))).map((x) => a[x % a.length]).join("") + "!";
    setP1(p); setP2(p); setShow(true); clr("p1"); clr("p2");
    toast.success("Parol yaratildi — nusxa oling");
  };
  return (
    <>
      {backHref && <Link href={backHref} className="oc-row inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"><ArrowLeft className="h-4 w-4" />Foydalanuvchilarga qaytish</Link>}
      <form onSubmit={submit} noValidate className="grid grid-cols-1 items-start gap-4 min-[1100px]:grid-cols-[minmax(0,1.3fr)_minmax(280px,1fr)]">
        <div className="flex flex-col gap-4">
          <Sec n={1} t="Rol" d="Hisob nima qila olishi shu tanlovga bog‘liq" delay={40}>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-2.5" role="radiogroup" aria-label="Rol">
              {(Object.keys(RC) as Role[]).map((k) => {
                const r = RC[k], on = role === k;
                return (
                  <label key={k} className={cn("relative flex cursor-pointer flex-col gap-1.5 rounded-2xl border bg-[var(--bg-card)] p-3.5 transition-[border-color,box-shadow,transform] hover:-translate-y-px focus-within:outline focus-within:outline-2 focus-within:outline-[var(--brand)]",
                    on ? "border-[var(--brand)] shadow-[0_0_0_3px_var(--brand-soft)]" : "border-[var(--border)]")}>
                    <input type="radio" name="role" value={k} checked={on} onChange={() => { setRole(k); setEid(""); setErrs({}); }} className="absolute opacity-0" />
                    <span className="flex items-center gap-2.5"><span className={cn("grid h-[34px] w-[34px] place-items-center rounded-[11px]", on ? "bg-[var(--brand)] text-white" : "bg-[var(--bg-soft)]")}><r.I className="h-[18px] w-[18px]" /></span><b className="text-sm font-semibold">{r.l}</b></span>
                    <p className="text-[12.5px] leading-snug text-[var(--text-muted)]">{r.d}</p>
                  </label>
                );
              })}
            </div>
          </Sec>
          {ten && (
            <Sec n={2} t="Muassasa va xodim" d={req ? "Hisob mavjud xodim kartasiga biriktiriladi" : "Xodim kartasiga biriktirish ixtiyoriy"} delay={80}>
              <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Muassasa
                <select value={hid} onChange={(e) => { setHid(e.target.value); setEid(""); clr("h"); }} className={cn("input-field font-normal", errs.h && "!border-[var(--danger)]")}>
                  <option value="">Muassasani tanlang</option>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {((hospQ.data as any[]) ?? []).map((h) => <option key={h.id} value={h.id}>{h.name} ({h.code})</option>)}
                </select><Err m={errs.h} />
              </label>
              <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">
                <span>Xodim {!req && <span className="font-normal text-[var(--text-muted)]">(ixtiyoriy)</span>}</span>
                <select value={eid} disabled={!hid || empQ.isLoading} onChange={(e) => { setEid(e.target.value); clr("e"); }} className={cn("input-field font-normal", errs.e && "!border-[var(--danger)]")}>
                  <option value="">{!hid ? "Avval muassasani tanlang" : empQ.isLoading ? "Yuklanmoqda..." : req ? "Xodimni tanlang" : "Xodimga biriktirmaslik"}</option>
                  {emps.map((e) => <option key={e.id} value={e.id} disabled={!!e.user}>{e.fullName} — {e.position?.name || "Lavozimsiz"}{e.user ? " (login bor)" : ""}</option>)}
                </select>
                {errs.e ? <Err m={errs.e} /> : hid && !empQ.isLoading && <span className="text-[11.5px] font-normal text-[var(--text-muted)]">{emps.filter((e) => !e.user).length} ta xodimda hali login yo‘q</span>}
              </label>
            </Sec>
          )}
          <Sec n={ten ? 3 : 2} t="Kirish ma’lumotlari" d="Login keyin o‘zgartirilmaydi" delay={120}>
            <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold">Login
              <div className="relative">
                <AtSign className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input value={u} onChange={(e) => { setU(e.target.value.toLowerCase().replace(/\s/g, "")); clr("u"); }} placeholder={RC[role].ph} autoComplete="off" autoCapitalize="none" spellCheck={false} className={cn("input-field !pl-10 font-normal", errs.u && "!border-[var(--danger)]")} />
              </div>
              {errs.u ? <Err m={errs.u} /> : <span className="text-[11.5px] font-normal text-[var(--text-muted)]">Faqat kichik harf, raqam va _ · kamida 3 belgi</span>}
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 text-[12.5px] font-semibold"><label htmlFor="p1">Parol</label>
                <Pw id="p1" value={p1} onChange={(v) => { setP1(v); clr("p1"); }} show={show} setShow={setShow} bad={!!errs.p1} />
                <div className="flex gap-1">{[1, 2, 3, 4].map((i) => <i key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i <= s ? SC[s] : "bg-[var(--bg-soft)]")} />)}</div>
                <div className="flex justify-between text-[11.5px] font-normal text-[var(--text-muted)]"><span>{s ? SL[s] : "Kamida 6 ta belgi"}</span><span>{p1.length} belgi</span></div>
                <Err m={errs.p1} />
              </div>
              <div className="flex flex-col gap-1.5 text-[12.5px] font-semibold"><label htmlFor="p2">Parolni tasdiqlang</label>
                <Pw id="p2" value={p2} onChange={(v) => { setP2(v); clr("p2"); }} show={show} setShow={setShow} bad={!!errs.p2} /><Err m={errs.p2} />
              </div>
            </div>
            <div><button type="button" onClick={gen} className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-[12.5px] font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]"><WandSparkles className="h-4 w-4" />Kuchli parol yaratish</button></div>
          </Sec>
        </div>

        <aside className="card oc-row flex flex-col gap-4 p-5 min-[1100px]:sticky min-[1100px]:top-4" style={{ animationDelay: "160ms" }}>
          <div><h3 className="text-[15px] font-semibold">Yaratiladigan hisob</h3><p className="mt-0.5 text-xs text-[var(--text-muted)]">Tekshirib, tasdiqlang</p></div>
          <div className="flex items-center gap-3 rounded-2xl bg-[var(--bg-soft)] p-3">
            <Ava name={emp?.fullName || RC[role].l} size={44} />
            <div className="min-w-0">
              <b className="block truncate font-semibold">@{u || RC[role].ph}</b>
              <Pill className={cn("mt-1", ROLE[role][1])}>{RC[role].l}</Pill>
              <div className="mt-1 text-[13px] text-[var(--text-muted)]">{ten ? `${hosp?.name ?? "Muassasa tanlanmagan"}${emp ? ` · ${emp.fullName}` : ""}` : role === "ASSISTANT_ADMIN" ? "Muassasalar keyin biriktiriladi" : "Barcha muassasalar (faqat ko‘rish)"}</div>
            </div>
          </div>
          <div className="flex flex-col gap-1.5 text-[13px]">
            {RC[role].p.map(([l, ok]) => (
              <div key={l} className={cn("flex items-center gap-[7px]", !ok && "text-[var(--text-muted)]")}>{ok ? <Check className="h-[15px] w-[15px] text-[var(--success)]" /> : <X className="h-[15px] w-[15px] text-[var(--danger)]" />}{l}</div>
            ))}
          </div>
          <button type="submit" disabled={busy} className="btn-primary !min-h-[46px]">
            {busy ? <span className="h-[15px] w-[15px] animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <UserPlus className="h-4 w-4" />}{busy ? "Yaratilmoqda..." : "Hisob yaratish"}
          </button>
          <p className="text-center text-[11.5px] text-[var(--text-muted)]">Parolni xodimga xavfsiz kanal orqali bering. Email ulansa, xodim parolni o‘zi tiklay oladi.</p>
        </aside>
      </form>
    </>
  );
}
