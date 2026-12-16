const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const ts = require("typescript");

const sourcePath = path.join(__dirname, "../lib/post-schedule-rotation.ts");
const output = ts.transpileModule(fs.readFileSync(sourcePath, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const loaded = new Module(sourcePath);
loaded._compile(output, sourcePath);
const { fillRotation } = loaded.exports;

const CARRY = "2026-09-30";
const OFF = "STATUS:DAY_OFF";
const october = Array.from({ length: 31 }, (_, i) => `2026-10-${String(i + 1).padStart(2, "0")}`);
const fill = (overrides = {}) => fillRotation({
  cells: {}, employeeIds: ["a", "b", "c", "d"], carryDate: CARRY, monthDates: october,
  dayShiftId: "D", nightShiftId: "N", offValue: OFF,
  carryNightEmployeeIds: new Set(), carryLocked: false, overwrite: false, ...overrides,
});
// 08:00–20:00 / 20:00–08:00: oy ichiga tushgan soatlar
const hours = (cells, dates = october) => Object.entries(cells).reduce((sum, [key, value]) => {
  const date = key.split(":")[1];
  if (value === "D") return sum + (date === CARRY ? 0 : 12);
  if (value === "N") return sum + (date === CARRY ? 8 : date === dates.at(-1) ? 4 : 12);
  return sum;
}, 0);
const row = (cells, id, count) => october.slice(0, count).map((date) => cells[`${id}:${date}`]);

const empty = fill();
assert.equal(hours(empty.cells), 744, "4 xodim 31 kunlik oyni to'liq yopadi");
assert.deepEqual(empty.conflicts, []);
assert.deepEqual(row(empty.cells, "a", 5), ["D", "N", OFF, OFF, "D"]);
for (const date of october) {
  const values = ["a", "b", "c", "d"].map((id) => empty.cells[`${id}:${date}`]).sort();
  assert.deepEqual(values, ["D", "N", OFF, OFF].sort(), `${date}: bitta kunduzgi va bitta tungi`);
}
assert.equal(hours(fill({ monthDates: october.slice(0, 30) }).cells, october.slice(0, 30)), 720);
assert.equal(hours(fill({ employeeIds: [..."abcdefgh"] }).cells), 1488, "8 xodim — ikki post");

// Oldingi oy rejasidan tun kelgan: katakka tegilmaydi, o'sha xodim 1-kuni dam oladi
for (const id of ["a", "b", "c", "d"]) {
  const key = `${id}:${CARRY}`;
  const { cells } = fill({ cells: { [key]: "N" }, carryNightEmployeeIds: new Set([id]), carryLocked: true });
  assert.deepEqual(Object.keys(cells).filter((k) => k.endsWith(CARRY)), [key]);
  assert.deepEqual(row(cells, id, 3), [OFF, OFF, "D"]);
  assert.equal(hours(cells), 744);
}
assert.ok(!Object.keys(fill({ carryLocked: true }).cells).some((key) => key.endsWith(CARRY)));

// To'ldirilgan katak faqat ruxsat bilan almashadi; boshqa xodimga tegilmaydi
const filled = { "a:2026-10-01": "STATUS:SICK", "z:2026-10-01": "D" };
const kept = fill({ cells: filled });
assert.deepEqual(kept.conflicts, ["a:2026-10-01"]);
assert.equal(kept.cells["a:2026-10-01"], "STATUS:SICK");
const replaced = fill({ cells: filled, overwrite: true });
assert.equal(replaced.cells["a:2026-10-01"], "D");
assert.equal(replaced.cells["z:2026-10-01"], "D");

// Qayta bosish hech narsani o'zgartirmaydi
const carrier = new Set([..."abcd"].filter((id) => empty.cells[`${id}:${CARRY}`] === "N"));
const again = fill({ cells: empty.cells, carryNightEmployeeIds: carrier });
assert.deepEqual(again, { cells: empty.cells, conflicts: [] });

console.log("post schedule rotation: OK");
