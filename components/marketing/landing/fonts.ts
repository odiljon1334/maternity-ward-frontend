import localFont from "next/font/local";

// Shriftlar loyihada turadi: next/font/google har build'da Google'dan yuklab, ba'zan build'ni yiqitardi.
// Faqat lotin va asosiy kirill. Ikkalasi SIL OFL 1.1 (https://openfontlicense.org):
// Inter — Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter)
// Manrope — Copyright 2018 The Manrope Project Authors (https://github.com/sharanda/manrope)
const headCyr = localFont({
  src: "../../../app/fonts/manrope-cyrillic.woff2", weight: "400 600", variable: "--font-spx-head-cyr", adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116" }],
});
const head = localFont({
  src: "../../../app/fonts/manrope-latin.woff2", weight: "400 600", variable: "--font-spx-head",
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});
const sansCyr = localFont({
  src: "../../../app/fonts/inter-cyrillic.woff2", weight: "400 500", variable: "--font-spx-sans-cyr", adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116" }],
});
const sans = localFont({
  src: "../../../app/fonts/inter-latin.woff2", weight: "400 500", variable: "--font-spx-sans",
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

/** Landing uslubidagi sahifalar ildiziga qo'yiladigan klasslar */
export const spxRootClass = `spx ${headCyr.variable} ${head.variable} ${sansCyr.variable} ${sans.variable}`;
