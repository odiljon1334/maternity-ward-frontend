"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { leadsApi, type TrialRequestPayload } from "@/lib/api";
import { SUPPORT_BOT_URL, SUPPORT_PHONE, SUPPORT_PHONE_LABEL } from "@/lib/contacts";
import { getStoredUtmParams, trackMarketingEvent } from "@/lib/tracking";
import { FLAT_MAX_STAFF } from "@/lib/pricing";

type Mode = "trial" | "demo";

const ORG_TYPES = [
  ["clinic", "Klinika"],
  ["factory", "Zavod"],
  ["office", "Ofis"],
  ["retail", "Savdo"],
  ["edu", "Ta'lim"],
  ["other", "Boshqa"],
] as const;

// Qiymat — oraliqning yuqori chegarasi (narx 1–50 = fiks, undan ortig'i kelishiladi)
const STAFF = [
  [10, "10 gacha"],
  [FLAT_MAX_STAFF, `11–${FLAT_MAX_STAFF}`],
  [200, `${FLAT_MAX_STAFF + 1}–200`],
  [500, "200 dan ortiq"],
] as const;

const REGIONS = [
  "Toshkent sh.", "Toshkent vil.", "Andijon", "Buxoro", "Farg'ona", "Jizzax", "Xorazm",
  "Namangan", "Navoiy", "Qashqadaryo", "Qoraqalpog'iston", "Samarqand", "Sirdaryo", "Surxondaryo",
];

const FACE_ID = [
  ["yes", "Ha"],
  ["no", "Yo'q, faqat mobil"],
  ["unknown", "Bilmayman"],
] as const;

const TIMES = ["Bugun", "Ertaga 10:00", "Ertaga 15:00", "Boshqa vaqt"] as const;

const COPY: Record<Mode, { title: [string, string]; sub: string; cta: string }> = {
  trial: {
    title: ["14 kun bepul.", "Hech qanday majburiyatsiz."],
    sub: "Ariza qoldiring — menejer siz bilan bog'lanib, kabinetingizni ochib beradi va birinchi xodimlarni qo'shishda yordam beradi.",
    cta: "Ariza qoldirish",
  },
  demo: {
    title: ["Tizimni jonli ko'ring.", "20 daqiqada."],
    sub: "Mutaxassis sizning sohangiz misolida davomat, smena, Excel hisobot va Telegram xabarlarini ko'rsatadi.",
    cta: "Demoga yozilish",
  },
};

const phoneDigits = (v: string) => v.replace(/\D/g, "").replace(/^998/, "").slice(0, 9);
const formatPhone = (v: string) => {
  const d = phoneDigits(v);
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return d ? `+998 ${parts.join(" ")}` : "";
};

function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <span className="lbl">{label}</span>
      <div className="chips">
        {options.map(([v, text]) => (
          <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function BoshlashForm() {
  const [mode, setMode] = useState<Mode>("trial");
  const [company, setCompany] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [orgType, setOrgType] = useState<(typeof ORG_TYPES)[number][0]>("clinic");
  const [staff, setStaff] = useState<number>(FLAT_MAX_STAFF);
  const [region, setRegion] = useState("");
  const [faceId, setFaceId] = useState<(typeof FACE_ID)[number][0]>("yes");
  const [time, setTime] = useState<(typeof TIMES)[number]>("Bugun");
  const [otherTime, setOtherTime] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<null | { telegramStart: string | null; offline: boolean }>(null);

  // /boshlash#demo — demo rejimida ochiladi (sahifada turganda havola bosilsa ham)
  useEffect(() => {
    const sync = () => setMode(window.location.hash === "#demo" ? "demo" : "trial");
    sync();
    void leadsApi.flushPending();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const switchMode = (m: Mode) => {
    setMode(m);
    window.history.replaceState(null, "", m === "demo" ? "#demo" : window.location.pathname);
  };

  const invalid = {
    company: company.trim().length < 2,
    name: name.trim().length < 2,
    phone: phoneDigits(phone).length !== 9,
  };
  const hasErrors = invalid.company || invalid.name || invalid.phone;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setError(null);
    if (hasErrors) {
      setError(invalid.phone && !invalid.company && !invalid.name
        ? "Telefon raqamini to'liq kiriting: +998 90 123 45 67"
        : "Belgilangan maydonlarni to'ldiring.");
      return;
    }
    const utm = getStoredUtmParams();
    const payload: TrialRequestPayload = {
      kind: mode,
      hospitalName: company.trim(),
      directorName: name.trim(),
      phone: `+998${phoneDigits(phone)}`,
      orgType,
      staffCount: staff,
      region: region || undefined,
      plan: staff <= FLAT_MAX_STAFF ? "start" : "korporativ",
      faceId: mode === "trial" && faceId !== "unknown" ? faceId === "yes" : undefined,
      contactTime: mode === "demo" ? (time === "Boshqa vaqt" ? otherTime.trim() || time : time) : undefined,
      utmSource: utm?.utm_source,
      utmMedium: utm?.utm_medium,
      utmCampaign: utm?.utm_campaign,
      pageUrl: window.location.href,
      website: website || undefined,
    };
    setSending(true);
    trackMarketingEvent("Lead_Submitted", { kind: mode, staffCount: staff, orgType });
    try {
      let res: Awaited<ReturnType<typeof leadsApi.trialRequest>>;
      try {
        res = await leadsApi.trialRequest(payload);
      } catch (err) {
        // Tarmoq yoki server xatosi — bir marta qayta urinamiz
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status && status < 500) throw err;
        await new Promise((r) => setTimeout(r, 1500));
        res = await leadsApi.trialRequest(payload);
      }
      setDone({ telegramStart: res?.telegramStart ?? null, offline: false });
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 429) {
        setError("Juda ko'p so'rov yuborildi. Iltimos, Telegram orqali yozing.");
      } else if (status === 400) {
        setError("Ma'lumotlarni tekshirib, qayta yuboring.");
      } else {
        // Lead yo'qolmasin: brauzerda saqlanadi, keyingi tashrifda qayta yuboriladi
        leadsApi.savePending(payload);
        setDone({ telegramStart: null, offline: true });
      }
    } finally {
      setSending(false);
    }
  };

  const copy = COPY[mode];
  const show = (k: keyof typeof invalid) => touched && invalid[k];

  return (
    <main className="req">
      <div className="left">
        <div className="eyebrow" style={{ justifyContent: "flex-start" }}>
          {mode === "demo" ? "Demo" : "Boshlash"}
        </div>
        <h1 className="lum" style={{ marginTop: 16 }}>
          {copy.title[0]}
          <br />
          {copy.title[1]}
        </h1>
        <p>{copy.sub}</p>
        <ol className="steps">
          <li><span>01</span><div><b>Ariza</b>Kompaniya, xodimlar soni va telefon raqamingiz.</div></li>
          <li><span>02</span><div><b>Qo&apos;ng&apos;iroq</b>Menejer ish vaqtida bog&apos;lanadi va ehtiyojni aniqlaydi.</div></li>
          <li>
            <span>03</span>
            {mode === "demo" ? (
              <div><b>Jonli namoyish</b>20 daqiqada sizning sohangiz misolida ko&apos;rsatamiz.</div>
            ) : (
              <div><b>Kabinet tayyor</b>Xodimlar, smenalar va terminal sozlanadi — 14 kun bepul ishlaysiz.</div>
            )}
          </li>
        </ol>
      </div>

      {done ? (
        <div className="card" role="status" aria-live="polite">
          <div className="done">
            <div className="ok" aria-hidden>✓</div>
            <h2 className="lum">{done.offline ? "Aloqa vaqtincha uzildi" : "Arizangiz qabul qilindi"}</h2>
            <p>
              {done.offline
                ? "Arizangiz shu brauzerda saqlandi va aloqa tiklanganda avtomatik yuboriladi. Tezroq bo'lishi uchun Telegram yoki telefon orqali bog'laning."
                : "Menejer ish vaqtida siz bilan bog'lanadi. Telegram'ni ulasangiz, sinov shartnomasi va javoblar shu yerga keladi."}
            </p>
            <div className="acts">
              <a
                className="btn-solid"
                href={done.telegramStart ? `${SUPPORT_BOT_URL}?start=${encodeURIComponent(done.telegramStart)}` : SUPPORT_BOT_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Telegram&apos;da davom etish
              </a>
              <a className="btn-ghost" href={`tel:${SUPPORT_PHONE}`}>
                {SUPPORT_PHONE_LABEL}
              </a>
              <Link className="cap" href="/" style={{ justifySelf: "center" }}>
                ← Bosh sahifa
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <form className={`card${mode === "demo" ? " demo" : ""}`} onSubmit={submit} noValidate>
          <div className={`sw2${mode === "demo" ? " demo" : ""}`} role="tablist" aria-label="Ariza turi">
            <span className="knob" aria-hidden />
            <button type="button" role="tab" aria-selected={mode === "trial"} className={mode === "trial" ? "on" : ""} onClick={() => switchMode("trial")}>
              14 kunlik sinov
            </button>
            <button type="button" role="tab" aria-selected={mode === "demo"} className={mode === "demo" ? "on" : ""} onClick={() => switchMode("demo")}>
              Demo ko&apos;rish
            </button>
          </div>

          <label htmlFor="f-company">Kompaniya yoki muassasa nomi</label>
          <input id="f-company" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Masalan: Sharq Tekstil MChJ" maxLength={200} autoComplete="organization" aria-invalid={show("company")} />

          <div className="two">
            <div>
              <label htmlFor="f-name">Ismingiz</label>
              <input id="f-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ism Familiya" maxLength={150} autoComplete="name" aria-invalid={show("name")} />
            </div>
            <div>
              <label htmlFor="f-phone">Telefon</label>
              <input id="f-phone" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} placeholder="+998 90 123 45 67" inputMode="tel" type="tel" autoComplete="tel" aria-invalid={show("phone")} />
            </div>
          </div>

          <Chips label="Faoliyat turi" options={ORG_TYPES} value={orgType} onChange={setOrgType} />

          <div className="two">
            <div>
              <label htmlFor="f-staff">Xodimlar soni</label>
              <select id="f-staff" value={staff} onChange={(e) => setStaff(Number(e.target.value))}>
                {STAFF.map(([v, t]) => (
                  <option key={v} value={v}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="f-region">Hudud</label>
              <select id="f-region" value={region} onChange={(e) => setRegion(e.target.value)}>
                <option value="">Tanlang</option>
                {REGIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>

          {mode === "trial" ? (
            <Chips label="Face ID terminal kerakmi?" options={FACE_ID} value={faceId} onChange={setFaceId} />
          ) : (
            <>
              <Chips label="Qulay vaqt" options={TIMES.map((t) => [t, t] as const)} value={time} onChange={setTime} />
              {time === "Boshqa vaqt" && (
                <input aria-label="Qulay vaqtni yozing" style={{ marginTop: 8 }} value={otherTime} onChange={(e) => setOtherTime(e.target.value)} placeholder="Masalan: payshanba 14:00" maxLength={60} />
              )}
            </>
          )}

          {/* Honeypot: odam ko'rmaydi, botlar to'ldiradi */}
          <div className="hp" aria-hidden>
            <label htmlFor="f-website">Veb-sayt</label>
            <input id="f-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>

          <button className="cap submit" type="submit" disabled={sending}>
            {sending ? "Yuborilmoqda…" : copy.cta}
          </button>
          {error ? (
            <div className="err" role="alert">{error}</div>
          ) : (
            <div className="fnote">Raqamingiz faqat siz bilan bog&apos;lanish uchun ishlatiladi.</div>
          )}
        </form>
      )}
    </main>
  );
}
