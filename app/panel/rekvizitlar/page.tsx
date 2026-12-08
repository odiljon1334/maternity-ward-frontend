"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { companyProfileApi, photoUrl, type CompanyProfile } from "@/lib/api";

type Form = Omit<CompanyProfile, "logoUrl" | "updatedAt">;
type ApiError = { response?: { data?: { message?: string | string[] } } };
const errMsg = (e: unknown, fallback: string) => {
  const m = (e as ApiError)?.response?.data?.message;
  return (Array.isArray(m) ? m.join(", ") : m) || fallback;
};

const EMPTY: Form = {
  brandName: "", legalName: "", directorName: "", inn: "", bankName: "", bankAccount: "",
  mfo: "", oked: "", address: "", phone: "", email: "", telegram: "", invoicePrefix: "SP", invoiceDueDays: 10,
};

// Backend DTO bilan bir xil tekshiruv — xato serverga borguncha ko'rinsin
const RULES: Partial<Record<keyof Form, [RegExp, string]>> = {
  inn: [/^(\d{9})?$/, "STIR — 9 ta raqam"],
  bankAccount: [/^(\d{20})?$/, "Hisob raqami — 20 ta raqam"],
  mfo: [/^(\d{5})?$/, "MFO — 5 ta raqam"],
  oked: [/^(\d{5})?$/, "OKED — 5 ta raqam"],
  email: [/^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Email noto'g'ri"],
  invoicePrefix: [/^[A-Z]{1,6}$/, "1–6 ta lotin bosh harf"],
};
const DIGITS: (keyof Form)[] = ["inn", "bankAccount", "mfo", "oked"];

export default function RekvizitlarPage() {
  const qc = useQueryClient();
  const { data, isLoading, isError } = useQuery({ queryKey: ["company-profile"], queryFn: companyProfileApi.get });
  const [form, setForm] = useState<Form>(EMPTY);
  const fileRef = useRef<HTMLInputElement>(null);

  const loaded = useRef(false);

  // Faqat birinchi yuklashda — logo yuklanganda saqlanmagan tahrirlar o'chmasin
  useEffect(() => {
    if (!data || loaded.current) return;
    loaded.current = true;
    // Faqat tahrirlanadigan maydonlar (id, logoUrl, updatedAt PATCH'ga ketmasin)
    setForm(Object.fromEntries((Object.keys(EMPTY) as (keyof Form)[]).map((k) => [k, data[k] ?? EMPTY[k]])) as Form);
  }, [data]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const errors = Object.fromEntries(
    Object.entries(RULES)
      .filter(([k, [re]]) => !re.test(String(form[k as keyof Form] ?? "")))
      .map(([k, [, msg]]) => [k, msg]),
  ) as Partial<Record<keyof Form, string>>;
  const dueOk = Number.isInteger(form.invoiceDueDays) && form.invoiceDueDays >= 1 && form.invoiceDueDays <= 90;
  const valid = Object.keys(errors).length === 0 && dueOk;
  const dirty = !!data && (Object.keys(EMPTY) as (keyof Form)[]).some((k) => form[k] !== data[k]);

  const save = useMutation({
    mutationFn: () => companyProfileApi.update(form),
    onSuccess: (p) => {
      qc.setQueryData(["company-profile"], p);
      toast.success("Rekvizitlar saqlandi — yangi PDF'larda ishlatiladi");
    },
    onError: (e) => toast.error(errMsg(e, "Saqlab bo'lmadi")),
  });
  const logo = useMutation({
    mutationFn: (f: File) => companyProfileApi.uploadLogo(f),
    onSuccess: (p) => {
      qc.setQueryData(["company-profile"], p);
      toast.success("Logo yangilandi");
    },
    onError: (e) => toast.error(errMsg(e, "Logoni yuklab bo'lmadi")),
  });
  const removeLogo = useMutation({
    mutationFn: companyProfileApi.removeLogo,
    onSuccess: (p) => qc.setQueryData(["company-profile"], p),
    onError: (e) => toast.error(errMsg(e, "Logoni o'chirib bo'lmadi")),
  });

  const field = (k: keyof Form, label: string, opts: { placeholder?: string; max?: number; full?: boolean } = {}) => (
    <div className={opts.full ? "sm:col-span-2" : ""}>
      <label className="ui-label block" htmlFor={`cp-${k}`}>{label}</label>
      <input
        id={`cp-${k}`}
        className="input-field"
        value={String(form[k] ?? "")}
        placeholder={opts.placeholder}
        maxLength={opts.max}
        inputMode={DIGITS.includes(k) ? "numeric" : undefined}
        aria-invalid={!!errors[k]}
        onChange={(e) => {
          let v = e.target.value;
          if (DIGITS.includes(k)) v = v.replace(/\D/g, "");
          if (k === "invoicePrefix") v = v.toUpperCase().replace(/[^A-Z]/g, "");
          set(k, v as never);
        }}
      />
      {errors[k] && <p className="ui-error mt-1">{errors[k]}</p>}
    </div>
  );

  if (isLoading) return <div className="p-10 text-center text-sm text-[var(--text-muted)]">Yuklanmoqda...</div>;
  if (isError) return <div className="p-10 text-center text-sm text-red-500">Rekvizitlarni yuklab bo&apos;lmadi</div>;

  const logoSrc = photoUrl(data?.logoUrl);
  const year = new Date().getFullYear();
  const missingBank = !form.bankAccount || !form.mfo || !form.inn;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[10px] font-semibold tracking-wider text-indigo-500">SOZLAMALAR</div>
          <h1 className="mt-1 text-[26px] font-semibold tracking-tight text-[var(--text-primary)]">Rekvizitlar va hujjat ko&apos;rinishi</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">Hisob-varaq va sinov shartnomasi PDF&apos;larida chiqadigan kompaniya ma&apos;lumotlari.</p>
        </div>
        <button className="btn-primary inline-flex items-center gap-2" disabled={!valid || !dirty || save.isPending} onClick={() => save.mutate()}>
          <Save className="h-4 w-4" /> {save.isPending ? "Saqlanmoqda..." : "Saqlash"}
        </button>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Brend</h2>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <div className="grid h-20 w-20 place-items-center overflow-hidden rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-hover)]">
                {logoSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element -- backend'dagi yuklangan fayl
                  <img src={logoSrc} alt="Kompaniya logosi" className="h-full w-full object-contain p-1.5" />
                ) : (
                  <ImagePlus className="h-6 w-6 text-[var(--text-muted)]" />
                )}
              </div>
              <div className="space-y-2">
                <div className="flex gap-2">
                  <button className="btn-secondary text-sm" disabled={logo.isPending} onClick={() => fileRef.current?.click()}>
                    {logo.isPending ? "Yuklanmoqda..." : logoSrc ? "Logoni almashtirish" : "Logo yuklash"}
                  </button>
                  {logoSrc && (
                    <button className="btn-ghost inline-flex items-center gap-1 text-sm text-red-500" disabled={removeLogo.isPending} onClick={() => removeLogo.mutate()}>
                      <Trash2 className="h-4 w-4" /> O&apos;chirish
                    </button>
                  )}
                </div>
                <p className="ui-help">PNG yoki JPG, 3 MB gacha. Kvadrat logo PDF&apos;da eng yaxshi ko&apos;rinadi.</p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    if (f.size > 3 * 1024 * 1024) return void toast.error("Fayl 3 MB dan katta");
                    logo.mutate(f);
                  }}
                />
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">{field("brandName", "Brend nomi", { max: 80 })}</div>
          </section>

          <section className="card p-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Yuridik ma&apos;lumotlar</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {field("legalName", "Yuridik nomi", { placeholder: "\"STAFFPLUS\" MChJ", max: 200 })}
              {field("directorName", "Rahbar (F.I.O.)", { max: 150 })}
              {field("inn", "STIR (INN)", { placeholder: "9 ta raqam", max: 9 })}
              {field("oked", "OKED", { placeholder: "5 ta raqam", max: 5 })}
              {field("address", "Yuridik manzil", { max: 250, full: true })}
            </div>
          </section>

          <section className="card p-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Bank rekvizitlari</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {field("bankName", "Bank nomi", { placeholder: "Masalan: Kapitalbank, Andijon filiali", max: 150, full: true })}
              {field("bankAccount", "Hisob raqami (h/r)", { placeholder: "20 ta raqam", max: 20 })}
              {field("mfo", "MFO", { placeholder: "5 ta raqam", max: 5 })}
            </div>
          </section>

          <section className="card p-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Aloqa va hisob-varaq</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {field("phone", "Telefon", { max: 30 })}
              {field("email", "Email", { max: 120 })}
              {field("telegram", "Telegram", { placeholder: "@username", max: 64 })}
              {field("invoicePrefix", "Hisob-varaq prefiksi", { max: 6 })}
              <div>
                <label className="ui-label block" htmlFor="cp-due">To&apos;lov muddati, kun</label>
                <input
                  id="cp-due"
                  type="number"
                  min={1}
                  max={90}
                  className="input-field"
                  value={form.invoiceDueDays}
                  aria-invalid={!dueOk}
                  onChange={(e) => set("invoiceDueDays", Math.trunc(Number(e.target.value)))}
                />
                {!dueOk && <p className="ui-error mt-1">1–90 kun</p>}
              </div>
            </div>
          </section>
        </div>

        {/* Jonli ko'rinish — PDF sarlavhasi va rekvizitlar bloki */}
        <aside className="xl:sticky xl:top-6 h-fit">
          <div className="text-xs font-medium text-[var(--text-muted)] mb-2">Hisob-varaq ko&apos;rinishi</div>
          <div className="rounded-2xl bg-white p-6 text-[11px] leading-relaxed text-slate-700 shadow-xl ring-1 ring-black/5">
            <div className="flex items-start justify-between gap-4 border-b-2 border-teal-700 pb-3">
              <div className="flex items-center gap-2.5">
                {logoSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element -- backend'dagi yuklangan fayl
                  <img src={logoSrc} alt="" className="h-10 w-10 object-contain" />
                ) : (
                  <div className="grid h-10 w-10 place-items-center rounded-lg bg-teal-700 text-sm font-bold text-white">
                    {(form.brandName || "S").slice(0, 1)}
                  </div>
                )}
                <div>
                  <div className="text-sm font-bold text-slate-900">{form.brandName || "Brend nomi"}</div>
                  <div className="text-slate-500">{form.legalName || "Yuridik nomi"}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-teal-700">HISOB-VARAQ</div>
                <div className="font-mono text-slate-500">№ {form.invoicePrefix || "SP"}-{year}-0001</div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <div className="font-semibold uppercase tracking-wide text-slate-400 text-[9px]">Ijrochi</div>
                <div className="font-semibold text-slate-900">{form.legalName || "—"}</div>
                <div>STIR: {form.inn || "—"}{form.oked ? ` · OKED: ${form.oked}` : ""}</div>
                <div>h/r: {form.bankAccount || "—"}</div>
                <div>{form.bankName || "Bank"} · MFO: {form.mfo || "—"}</div>
                {form.address && <div>{form.address}</div>}
                {(form.phone || form.email) && <div>{[form.phone, form.email].filter(Boolean).join(" · ")}</div>}
              </div>
              <div>
                <div className="font-semibold uppercase tracking-wide text-slate-400 text-[9px]">Buyurtmachi</div>
                <div className="font-semibold text-slate-900">Muassasa nomi</div>
                <div className="text-slate-400">Muassasa ma&apos;lumotlari</div>
              </div>
            </div>
            <div className="mt-3 rounded-lg border border-slate-200 p-2.5">
              <div className="flex justify-between"><span>StaffPlusPRO xizmati · 1 oy</span><b className="text-slate-900">600 000 so&apos;m</b></div>
            </div>
            <div className="mt-3 flex justify-between text-slate-500">
              <span>Rahbar: {form.directorName || "________"}</span>
              <span>To&apos;lov muddati: {form.invoiceDueDays} kun</span>
            </div>
          </div>
          {missingBank && (
            <p className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-600">
              STIR, hisob raqami va MFO to&apos;ldirilmaguncha hisob-varaqda ogohlantirish chiqadi — mijoz bank orqali to&apos;lay olmaydi.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
