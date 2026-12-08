/**
 * StaffPlusPRO — YAGONA narx hisoblash manbai (backend
 * src/common/utils/pricing.util.ts bilan bir xil bo'lishi shart).
 *
 * Joriy narx (2026-12):
 *  - 1–50 xodim: "Standart" — FIKS 600 000 so'm / oy.
 *  - 51+ xodim:  Kelishiladi (individual narx, admin panelda belgilanadi).
 *
 * Yillik to'lov: oylik narx × 10 (2 oy bepul).
 */

export const FLAT_MONTHLY_PRICE = 600_000;
export const FLAT_MAX_STAFF = 50;

export type PlanSlug = 'start' | 'biznes' | 'korporativ';

export interface StaffPricing {
  plan: PlanSlug;
  planLabel: string;
  isFlat: boolean;
  negotiated: boolean;
  /** Faqat "start" bosqichida — so'm/oy, aks holda null */
  flatMonthly: number | null;
  /** Faqat "start" bosqichida — chegirmagacha bo'lgan asl narx, so'm/oy */
  flatMonthlyOriginal: number | null;
  /** "biznes"/"korporativ" bosqichlarida — so'm/xodim/oy, aks holda null */
  perEmployeeMonthly: number | null;
  /** "biznes"/"korporativ" bosqichlarida — so'm/xodim/yil (oylik × 10) */
  perEmployeeAnnual: number | null;
  /** Hisoblangan umumiy oylik to'lov (negotiated bo'lsa — null) */
  monthlyTotal: number | null;
  /** Hisoblangan umumiy yillik to'lov (negotiated bo'lsa — null) */
  annualTotal: number | null;
}

export const ANNUAL_MULTIPLIER = 10; // 12 oy narxi o'rniga 10 oy — 2 oy bepul

export function getStaffPricing(staffCount: number): StaffPricing {
  const n = Math.max(0, Math.floor(staffCount || 0));
  if (n <= FLAT_MAX_STAFF) {
    return {
      plan: 'start',
      planLabel: 'Standart',
      isFlat: true,
      negotiated: false,
      flatMonthly: FLAT_MONTHLY_PRICE,
      flatMonthlyOriginal: null,
      perEmployeeMonthly: null,
      perEmployeeAnnual: null,
      monthlyTotal: FLAT_MONTHLY_PRICE,
      annualTotal: FLAT_MONTHLY_PRICE * ANNUAL_MULTIPLIER,
    };
  }
  return {
    plan: 'korporativ',
    planLabel: 'Kelishilgan',
    isFlat: false,
    negotiated: true,
    flatMonthly: null,
    flatMonthlyOriginal: null,
    perEmployeeMonthly: null,
    perEmployeeAnnual: null,
    monthlyTotal: null,
    annualTotal: null,
  };
}

export function formatSom(value: number): string {
  return new Intl.NumberFormat('uz-UZ').format(Math.round(value)).replace(/,/g, ' ');
}
