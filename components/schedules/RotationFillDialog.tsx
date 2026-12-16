"use client";
import { t, useT } from "@/lib/i18n";

import { useMemo, useState } from "react";
import { CalendarSync } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field, Select } from "@/components/ui/FormControls";
import { ROTATION_LENGTH, fillRotation } from "@/lib/post-schedule-rotation";
import { shiftKind } from "@/lib/post-schedule-stats";

type RotationShift = { id: string; name: string; startTime: string; endTime: string; isOvernight?: boolean; type?: string };

type Props = {
  /** Faqat post xodimlari, jadvaldagi tartibda */
  employees: { id: string; fullName: string; position?: { name?: string } | null }[];
  shifts: RotationShift[];
  cells: Record<string, string>;
  carryDate: string;
  monthDates: string[];
  canonicalCarryInKeys: Set<string>;
  onClose: () => void;
  onFill: (cells: Record<string, string>) => void;
};

export function RotationFillDialog({ employees, shifts, cells, carryDate, monthDates, canonicalCarryInKeys, onClose, onFill }: Props) {
  useT();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pairKey, setPairKey] = useState("");
  const [overwrite, setOverwrite] = useState(false);

  // Faqat bir-birini 24 soatga to'ldiradigan kunduzgi + tungi juftliklar
  const pairs = useMemo(() => shifts
    .filter((day) => shiftKind(day) === "DAY")
    .flatMap((day) => shifts
      .filter((night) => shiftKind(night) === "NIGHT" && night.startTime === day.endTime && night.endTime === day.startTime)
      .map((night) => ({ key: `${day.id}:${night.id}`, day, night }))), [shifts]);
  const pair = pairs.find((item) => item.key === pairKey) ?? pairs[0];

  const employeeIds = employees.filter((employee) => selected.has(employee.id)).map((employee) => employee.id);
  const result = pair && fillRotation({
    cells,
    employeeIds,
    carryDate,
    monthDates,
    dayShiftId: pair.day.id,
    nightShiftId: pair.night.id,
    offValue: "STATUS:DAY_OFF",
    carryNightEmployeeIds: new Set(employeeIds.filter((id) => {
      const shift = shifts.find((item) => item.id === cells[`${id}:${carryDate}`]);
      return !!shift && shiftKind(shift) === "NIGHT";
    })),
    carryLocked: canonicalCarryInKeys.size > 0,
    overwrite,
  });

  const toggle = (id: string) => setSelected((current) => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  return (
    <Dialog
      open
      onClose={onClose}
      title={t("m.ps.rot.title")}
      description={t("m.ps.rot.desc")}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose}>{t("m.cancel")}</Button>
          <Button onClick={() => result && onFill(result.cells)} disabled={!result || !employeeIds.length}><CalendarSync className="h-4 w-4" />{t("m.ps.rot.fill")}</Button>
        </>
      )}
    >
      <div className="space-y-4">
        <Field label={t("m.ps.rot.shifts")} htmlFor="rotation-shifts" error={pair ? undefined : t("m.ps.rot.noPair")}>
          <Select id="rotation-shifts" value={pair?.key ?? ""} disabled={!pair} onChange={(event) => setPairKey(event.target.value)}>
            {pairs.map(({ key, day, night }) => <option key={key} value={key}>{day.name} {day.startTime}–{day.endTime} + {night.name} {night.startTime}–{night.endTime}</option>)}
          </Select>
        </Field>

        <fieldset>
          <legend className="ui-label">{t("m.ps.rot.employees", { n: employeeIds.length })}</legend>
          <div className="max-h-64 overflow-y-auto rounded-xl border border-[var(--border)]">
            {employees.map((employee) => (
              <label key={employee.id} className="flex cursor-pointer items-center gap-3 border-b border-[var(--border)] px-3 py-2 text-sm last:border-b-0 hover:bg-[var(--bg-soft)]">
                <input type="checkbox" checked={selected.has(employee.id)} onChange={() => toggle(employee.id)} className="h-4 w-4 flex-none accent-[var(--brand)]" />
                <span className="min-w-0">
                  <span className="block font-semibold text-[var(--text-primary)]">{employee.fullName}</span>
                  <span className="block text-xs text-[var(--text-muted)]">{employee.position?.name}</span>
                </span>
              </label>
            ))}
            {!employees.length && <p className="p-4 text-center text-sm text-[var(--text-muted)]">{t("m.ps.rot.noEmployees")}</p>}
          </div>
          <p className="ui-help">{t("m.ps.rot.hint")}</p>
        </fieldset>

        {employeeIds.length % ROTATION_LENGTH !== 0 && (
          <p role="status" className="rounded-xl bg-[var(--warning-soft)] px-3 py-2.5 text-xs leading-relaxed text-[var(--warning-strong)]">{t("m.ps.rot.notFull")}</p>
        )}
        {!!result?.conflicts.length && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-[var(--warning-soft)] px-3 py-2.5 text-xs leading-relaxed text-[var(--warning-strong)]">
            <input type="checkbox" checked={overwrite} onChange={(event) => setOverwrite(event.target.checked)} className="mt-0.5 h-4 w-4 flex-none accent-[var(--brand)]" />
            <span>{t("m.ps.rot.overwrite", { n: result.conflicts.length })}</span>
          </label>
        )}
      </div>
    </Dialog>
  );
}
