"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { FolderKey, Info, RotateCcw, X } from "lucide-react";
import { usersApi } from "@/lib/api";

// Backenddagi src/common/permissions.ts katalogiga mos (qo'lda sinxron
// saqlanadi — yangi ruxsat qo'shilsa, ikkalasi ham yangilanishi kerak).
export const PERMISSION_GROUPS: { module: string; items: { key: string; label: string }[] }[] = [
  {
    module: "Ish haqi (Payroll)",
    items: [
      { key: "payroll.view", label: "Ish haqi ma'lumotlarini ko'rish" },
      { key: "payroll.approve", label: "Ish haqini tasdiqlash" },
    ],
  },
  {
    module: "To'lovlar (Payments)",
    items: [
      { key: "payments.view", label: "To'lovlarni ko'rish" },
      { key: "payments.edit", label: "To'lov qo'shish/tahrirlash" },
    ],
  },
  {
    module: "Davomat",
    items: [{ key: "attendance.view", label: "Davomatni ko'rish" }],
  },
  {
    module: "Xodimlar",
    items: [{ key: "employees.edit", label: "Xodimlarni tahrirlash" }],
  },
  {
    module: "Hisobotlar",
    items: [{ key: "reports.view", label: "Hisobotlarni ko'rish/yuklab olish" }],
  },
];

type PermissionsData = {
  userId: string;
  role: string;
  defaults: string[];
  overrides: { permission: string; granted: boolean; updatedAt: string }[];
  effective: string[];
};

export function UserPermissionsModal({
  userId,
  userLabel,
  onClose,
}: {
  userId: string;
  userLabel: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();

  const { data, isLoading } = useQuery<PermissionsData>({
    queryKey: ["user-permissions", userId],
    queryFn: () => usersApi.getPermissions(userId),
  });

  const mutation = useMutation({
    mutationFn: ({ permission, granted }: { permission: string; granted: boolean | null }) =>
      usersApi.setPermission(userId, permission, granted),
    onSuccess: (result) => {
      qc.setQueryData(["user-permissions", userId], result);
      qc.invalidateQueries({ queryKey: ["panel-users"] });
      qc.invalidateQueries({ queryKey: ["permissions-users"] });
      toast.success("Ruxsat yangilandi");
    },
    onError: (e: unknown) => {
      const msg =
        (e as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Xatolik yuz berdi";
      toast.error(msg);
    },
  });

  const effective = new Set(data?.effective ?? []);
  const overrideMap = new Map((data?.overrides ?? []).map((o) => [o.permission, o.granted]));

  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="ui-dialog-backdrop" />
        <DialogPrimitive.Content className="ui-dialog-panel !flex !max-h-[90vh] !max-w-[560px] !flex-col !p-0">
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
            <div><DialogPrimitive.Title className="text-[17px] font-semibold">Ruxsatlarni sozlash</DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-[12.5px] text-[var(--text-muted)]">{userLabel}{data?.role ? ` · ${data.role}` : ""}</DialogPrimitive.Description></div>
            <DialogPrimitive.Close aria-label="Yopish" className="grid h-9 w-9 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)]"><X className="h-4 w-4" /></DialogPrimitive.Close>
          </div>
          <div className="flex flex-col gap-3.5 overflow-y-auto px-5 py-4">
            <div className="flex gap-2 rounded-[14px] bg-[var(--bg-soft)] px-3.5 py-3 text-[12.5px] leading-relaxed">
              <Info className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>Rolning asosiy huquqlari o‘zgarmaydi — bu yerda faqat shu foydalanuvchi uchun qo‘shimcha ruxsat beriladi yoki standart ruxsat olib tashlanadi. Sariq halqa — standartdan farqli.</span>
            </div>
            {isLoading ? [0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-[14px] bg-[var(--bg-soft)]" />) : PERMISSION_GROUPS.map((group) => (
              <div key={group.module} className="flex flex-col gap-2.5 rounded-[14px] border border-[var(--border)] px-3.5 py-3">
                <div className="flex items-center gap-2 text-[13px] font-semibold"><FolderKey className="h-4 w-4 text-[var(--text-muted)]" />{group.module}
                  <span className="ml-auto text-xs font-normal text-[var(--text-muted)]">{group.items.filter((x) => effective.has(x.key)).length}/{group.items.length}</span></div>
                {group.items.map((item) => {
                  const isOn = effective.has(item.key), hasOverride = overrideMap.has(item.key), isDefault = (data?.defaults ?? []).includes(item.key);
                  return (
                    <div key={item.key} className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-medium">{item.label}</div>
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">{item.key}</span>
                        <span className="ml-2 text-[11px] text-[var(--text-muted)]">{hasOverride ? (isOn ? "· standartdan tashqari berilgan" : "· standartdan olib tashlangan") : isDefault ? "· standart" : ""}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {hasOverride && (
                          <button type="button" title="Standartga qaytarish" aria-label="Standartga qaytarish" disabled={mutation.isPending} onClick={() => mutation.mutate({ permission: item.key, granted: null })}
                            className="grid h-8 w-8 place-items-center rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]"><RotateCcw className="h-3.5 w-3.5" /></button>
                        )}
                        <button type="button" role="switch" aria-checked={isOn} aria-label={item.label} disabled={mutation.isPending} onClick={() => mutation.mutate({ permission: item.key, granted: !isOn })}
                          className={`relative h-6 w-10 flex-shrink-0 rounded-full transition-colors disabled:opacity-50 ${isOn ? "bg-[var(--success)]" : "bg-[var(--border-strong)]"} ${hasOverride ? "ring-2 ring-[var(--warning)] ring-offset-2 ring-offset-[var(--bg-card)]" : ""}`}>
                          <span className={`absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow transition-transform duration-200 ${isOn ? "translate-x-4" : ""}`} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="border-t border-[var(--border)] px-5 py-3.5"><DialogPrimitive.Close className="btn-secondary w-full">Yopish</DialogPrimitive.Close></div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
