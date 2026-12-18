// Verifies the seed matches docs/FOOD_LIST.md item by item. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseFoodList, FOOD_LIST_PATH } from "./food-list.mjs";

const md = readFileSync(FOOD_LIST_PATH, "utf8");
const { foods, notes } = parseFoodList(md);

test("every parsed item appears verbatim in FOOD_LIST.md", () => {
  for (const f of foods) assert.ok(md.includes(f.name), `not verbatim: ${f.name}`);
});

test("re-joining seeded items reproduces each source line exactly (no additions, no omissions)", () => {
  const groups = new Map();
  for (const f of foods) {
    const k = `${f.day_type}|${f.section}`;
    groups.set(k, [...(groups.get(k) ?? []), f]);
  }
  const joined = new Set(
    [...groups.values()].map((g) => g.sort((x, y) => x.sort_order - y.sort_order).map((f) => f.name).join(", ")),
  );
  const lines = md.split(/\r?\n/).filter((l) => l.startsWith("- ") && !l.startsWith("- Observaciones"));
  assert.equal(groups.size, lines.length, "one seeded group per source line");
  for (const line of lines) {
    const rest = line.slice(line.indexOf(":") + 1).trim();
    assert.ok(joined.has(rest), `line not reproduced by seed: ${line}`);
  }
});

test("expected counts per day/section", () => {
  const count = (d, s) => foods.filter((f) => f.day_type === d && f.section === s).length;
  assert.equal(count("A", "proteina"), 7);
  assert.equal(count("A", "verduras"), 12);
  assert.equal(count("A", "frutas"), 10);
  assert.equal(count("B", "verduras"), 12);
  assert.equal(count("B", "desayuno"), 12);
  assert.equal(count("A", "frutas") + count("B", "frutas"), 10, "fruit only exists on Day A");
});

test("day-specific exceptions are present in the source", () => {
  assert.ok(foods.some((f) => f.day_type === "B" && f.name === "Salmón"));
  assert.ok(!foods.some((f) => f.day_type === "A" && f.name === "Salmón"));
  assert.ok(foods.some((f) => f.day_type === "A" && f.section === "dont" && f.name === "Aguacate"));
  assert.equal(notes.length, 2);
});
