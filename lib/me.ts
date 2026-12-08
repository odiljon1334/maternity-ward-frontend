import { t } from "@/lib/i18n";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { photoUrl } from "@/lib/api";

const ROLE_UZ: Record<string, string> = {
  get SUPER_ADMIN() { return t("m.h18.1"); }, get ASSISTANT_ADMIN() { return t("m.h18.2"); }, get MINISTRY() { return t("m.h18.3"); }, get ADMIN() { return t("m.h18.4"); },
  get DIRECTOR() { return t("m.h18.5"); }, get DEPARTMENT_HEAD() { return t("m.h18.6"); }, get EMPLOYEE() { return t("m.h18.7"); },
};
export const roleUz = (r?: string) => (r ? ROLE_UZ[r] ?? r : "");

/** Navbar/sidebar uchun joriy foydalanuvchi: ism, rasm, rol.
 *  Rasm: avval hisob rasmi (avatarUrl), bo'lmasa xodim (turniket) rasmi. */
export function meView(profile: any, username?: string, role?: string) {
  const emp = profile?.employee;
  const empName = emp?.fullName || (emp && `${emp.lastName || ""} ${emp.firstName || ""}`.trim());
  const name: string = profile?.fullName || empName || username || "Foydalanuvchi";
  const raw = profile?.avatarUrl || emp?.photoUrl;
  return { name, photo: raw ? photoUrl(raw) : null, roleLabel: emp?.position?.name || roleUz(role ?? profile?.role) };
}
