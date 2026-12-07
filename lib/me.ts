/* eslint-disable @typescript-eslint/no-explicit-any */
import { photoUrl } from "@/lib/api";

const ROLE_UZ: Record<string, string> = {
  SUPER_ADMIN: "Super admin", ASSISTANT_ADMIN: "Yordamchi admin", MINISTRY: "Vazirlik", ADMIN: "Muassasa admini",
  DIRECTOR: "Direktor", DEPARTMENT_HEAD: "Bo‘lim boshlig‘i", EMPLOYEE: "Xodim",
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
