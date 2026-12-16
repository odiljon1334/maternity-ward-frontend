/** Kun – tun – dam – dam: 4 xodim bitta postni uzluksiz yopadi. */
export const ROTATION_LENGTH = 4;

type RotationInput = {
  /** Kalit — `${employeeId}:${YYYY-MM-DD}` */
  cells: Record<string, string>;
  employeeIds: string[];
  /** Oldingi oyning oxirgi kuni (← ustuni) */
  carryDate: string;
  monthDates: string[];
  dayShiftId: string;
  nightShiftId: string;
  offValue: string;
  /** ← ustunida tungi smenasi bor xodimlar: navbat shulardan davom etadi */
  carryNightEmployeeIds: Set<string>;
  /** Oldingi oy rejasidan kelgan tun bor — ← ustuniga tegilmaydi */
  carryLocked: boolean;
  overwrite: boolean;
};

/**
 * Tanlangan xodimlarni navbat bilan to'ldiradi. Har keyingi xodim siklni bir
 * kun kech boshlaydi. `conflicts` — boshqa qiymat bilan to'ldirilgan kataklar;
 * ular faqat `overwrite` bo'lsa almashtiriladi.
 */
export function fillRotation(input: RotationInput) {
  const { cells, employeeIds, carryDate, monthDates, dayShiftId, nightShiftId, offValue } = input;
  const cycle = [dayShiftId, nightShiftId, offValue, offValue];
  const carrier = employeeIds.findIndex((id) => input.carryNightEmployeeIds.has(id));
  // ← ustuni 0-kun. Tun o'tgan xodim u yerda siklning 1-bosqichida (tun) turadi;
  // bunday xodim bo'lmasa birinchi xodim oyning 1-kunini kunduzgidan boshlaydi.
  const shift = carrier >= 0 ? carrier + 1 : ROTATION_LENGTH - 1;
  const next = { ...cells };
  const conflicts: string[] = [];

  employeeIds.forEach((employeeId, index) => {
    [carryDate, ...monthDates].forEach((date, day) => {
      const isCarry = day === 0;
      if (isCarry && input.carryLocked) return;
      const phase = (((day - index + shift) % ROTATION_LENGTH) + ROTATION_LENGTH) % ROTATION_LENGTH;
      // Oldingi oydan shu oyga faqat tungi smena o'tadi
      const value = isCarry && phase !== 1 ? "" : cycle[phase];
      const key = `${employeeId}:${date}`;
      if (cells[key] && cells[key] !== value) {
        conflicts.push(key);
        if (!input.overwrite) return;
      }
      next[key] = value;
    });
  });

  return { cells: next, conflicts };
}
