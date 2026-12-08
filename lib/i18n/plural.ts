import type { Locale } from './locales';

/** Ko'plik shakli: `one` — 1 kun, `few` — 2 kun, `many` — 5 kun */
export type PluralForm = 'one' | 'few' | 'many';

/**
 * Qaysi ko'plik shakli kerakligini aniqlaydi.
 *
 * `Intl.PluralRules` ishlatilmaydi: Hermes'da Intl ba'zi qurilmalarda
 * qisqartirilgan holda keladi va ruscha qoidani jim turib buzadi. Qoida
 * o'zi 4 qator — uni shu yerda aniq yozib qo'yish ishonchliroq.
 */
export function pluralForm(locale: Locale, n: number): PluralForm {
  const abs = Math.abs(Math.trunc(n));

  if (locale === 'ru') {
    const mod10 = abs % 10;
    const mod100 = abs % 100;
    if (mod10 === 1 && mod100 !== 11) return 'one';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'few';
    return 'many';
  }

  // O'zbek tilida sondan keyin ot o'zgarmaydi ("1 kun", "5 kun") — bitta
  // shakl yetarli, lekin kalitlar barcha tillarda bir xil bo'lishi uchun
  // uchalasi ham mavjud va bir xil matnni ko'rsatadi.
  return abs === 1 ? 'one' : 'many';
}
