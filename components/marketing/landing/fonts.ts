import { Inter, Manrope } from "next/font/google";

const head = Manrope({ subsets: ["latin", "cyrillic"], weight: ["400", "500", "600"], variable: "--font-spx-head" });
const sans = Inter({ subsets: ["latin", "cyrillic"], weight: ["400", "500"], variable: "--font-spx-sans" });

/** Landing uslubidagi sahifalar ildiziga qo'yiladigan klasslar */
export const spxRootClass = `spx ${head.variable} ${sans.variable}`;
