const fs = require("node:fs");
const path = require("node:path");

const pagePath = path.join(
  __dirname,
  "..",
  "app",
  "dashboard",
  "settings",
  "page.tsx",
);
const source = fs.readFileSync(pagePath, "utf8");

if (source.includes(".scrollIntoView(")) {
  throw new Error(
    "Settings tab activation must not scroll the document viewport horizontally",
  );
}

// Redizayn (2026-12): bo'limlar yon menyuda — gorizontal tab aylantirish yo'q.
// Agar gorizontal tablar qaytsa, faqat o'z konteyneri aylanishi kerak.
if (source.includes("overflow-x-auto") && !source.includes("container.scrollTo({")) {
  throw new Error("Settings tabs must scroll only their own overflow container");
}

if (!/className="[^"]*\bp-4 lg:p-6\b[^"]*"/.test(source)) {
  throw new Error("Settings content wrapper must keep its responsive padding");
}

console.log("PASS: settings tabs stay inside the padded content viewport");
