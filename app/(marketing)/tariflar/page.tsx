import { permanentRedirect } from "next/navigation";

// Narx endi bosh sahifadagi "Narx" bo'limida (1–50 xodim — 600 000 so'm/oy).
export default function PricingPage() {
  permanentRedirect("/#price");
}
