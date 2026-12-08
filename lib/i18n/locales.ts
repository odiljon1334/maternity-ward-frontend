/**
 * Ilova qo'llab-quvvatlaydigan tillar.
 *
 * Kod BCP-47 ga mos: `uz` — o'zbek lotin, `uz-Cyrl` — o'zbek kirill,
 * `ru` — rus. Bu kodlar saqlanadi va qurilma tili bilan solishtiriladi,
 * shuning uchun ularni keyinroq o'zgartirmaslik kerak.
 */
export const LOCALES = ['uz', 'uz-Cyrl', 'ru'] as const;

export type Locale = (typeof LOCALES)[number];

/** Zaxira til — muassasalarning asosiy tili */
export const DEFAULT_LOCALE: Locale = 'uz';

/**
 * Til tanlash ro'yxati. Nom har doim o'sha tilning o'zida yoziladi —
 * ruscha biladigan xodim «Ruscha» degan o'zbekcha yozuvni izlamasligi kerak.
 */
export const LOCALE_OPTIONS: { code: Locale; name: string; short: string }[] = [
  { code: 'uz', name: "O'zbekcha", short: 'UZ' },
  { code: 'uz-Cyrl', name: 'Ўзбекча', short: 'ЎЗ' },
  { code: 'ru', name: 'Русский', short: 'RU' },
];

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/**
 * Qurilma tilini ilova tiliga moslaydi.
 *
 * `uz-Cyrl-UZ` → `uz-Cyrl`, `uz-Latn-UZ` va `uz-UZ` → `uz`, `ru-*` → `ru`.
 * Qolgan hamma holatda (ingliz, qozoq, qirg'iz…) `uz` qaytadi: ilova
 * O'zbekiston muassasalari uchun va lotin yozuvi eng keng tarqalgani.
 */
export function matchDeviceLocale(tags: readonly string[]): Locale {
  for (const raw of tags) {
    const tag = raw.toLowerCase();
    if (tag.startsWith('ru')) return 'ru';
    if (tag.startsWith('uz')) return tag.includes('cyrl') ? 'uz-Cyrl' : 'uz';
  }
  return DEFAULT_LOCALE;
}
