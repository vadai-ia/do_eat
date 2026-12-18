// Generates supabase/seed/01_foods.sql from docs/FOOD_LIST.md. Run: npm run seed:foods
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseFoodList } from "./food-list.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const { foods, notes } = parseFoodList();

const sql = [
  "-- GENERATED from docs/FOOD_LIST.md by scripts/gen-food-seed.mjs. Do not edit by hand.",
  "insert into foods (day_type, section, name, meal_hint, sort_order) values",
  foods.map((f) => `  (${q(f.day_type)}, ${q(f.section)}, ${q(f.name)}, ${q(f.meal_hint)}, ${f.sort_order})`).join(",\n"),
  "on conflict (day_type, section, name) do nothing;",
  "",
  "insert into food_day_notes (day_type, text, sort_order) values",
  notes.map((n) => `  (${q(n.day_type)}, ${q(n.text)}, ${n.sort_order})`).join(",\n") + ";",
  "",
].join("\n");

mkdirSync(path.join(ROOT, "supabase", "seed"), { recursive: true });
writeFileSync(path.join(ROOT, "supabase", "seed", "01_foods.sql"), sql, "utf8");
console.log(`foods: ${foods.length} rows · notes: ${notes.length} rows`);
