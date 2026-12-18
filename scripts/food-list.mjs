// Parses docs/FOOD_LIST.md (verbatim source of truth) into seed rows.
// Splitting rule (pending OPEN_QUESTIONS §A): split each line on commas that are NOT inside parentheses.
// Item text is kept exactly as written (only surrounding whitespace is trimmed).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const FOOD_LIST_PATH = path.join(ROOT, "docs", "FOOD_LIST.md");

const SECTION_MAP = {
  "Proteína": "proteina",
  "Verduras": "verduras",
  "Frutas": "frutas",
  "Desayuno": "desayuno",
  "Colaciones": "colaciones",
  "Comida": "comida",
  "Cena": "cena",
  "DO": "do",
  "DON'TS": "dont",
};

export function splitTopLevel(text) {
  const out = [];
  let depth = 0;
  let cur = "";
  for (const ch of text) {
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}

export function parseFoodList(md = readFileSync(FOOD_LIST_PATH, "utf8")) {
  const body = md.split(/^---\s*$/m).slice(1).join("---");
  const foods = [];
  const notes = [];
  let day = null;
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "DAY A") { day = "A"; continue; }
    if (line === "DAY B") { day = "B"; continue; }
    if (!line.startsWith("- ") || !day) continue;
    const m = line.slice(2).match(/^([^:(]+?)\s*(?:\(([^)]*)\))?:\s*(.*)$/);
    if (!m) throw new Error(`Unparseable line: ${line}`);
    const [, label, hint, rest] = m;
    if (label === "Observaciones") {
      notes.push({ day_type: day, text: rest, sort_order: notes.filter((n) => n.day_type === day).length });
      continue;
    }
    const section = SECTION_MAP[label];
    if (!section) throw new Error(`Unknown section "${label}" in: ${line}`);
    splitTopLevel(rest).forEach((name, i) => {
      foods.push({ day_type: day, section, name, meal_hint: hint ?? null, sort_order: i });
    });
  }
  return { foods, notes };
}
