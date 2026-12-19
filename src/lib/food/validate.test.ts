// Run: npm test  (uses the real parsed FOOD_LIST.md and the seeded rules text)
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateAnswer, validatePost, validateRecipe, type FoodRow, type RuleRow } from "./validate.ts";
import { parseFoodList } from "../../../scripts/food-list.mjs";

const parsed = parseFoodList() as { foods: { day_type: "A" | "B"; section: string; name: string }[] };
const foods: FoodRow[] = parsed.foods.map((f, i) => ({ ...f, id: String(i), is_active: true }));
const rules: RuleRow[] = [
  { day_type: "A", kind: "forbidden_term", term: "salmon", message_es: "El salmón solo va en Día B.", is_active: true },
  { day_type: "B", kind: "forbidden_term", term: "mozzarella", message_es: "El queso mozzarella no está permitido.", is_active: true },
  { day_type: "B", kind: "forbidden_term", term: "panela", message_es: "El queso panela no está permitido.", is_active: true },
  { day_type: "B", kind: "forbidden_term", term: "__fruit_day_a__", message_es: "En Día B no va fruta.", is_active: true },
  { day_type: "B", kind: "forbidden_term", term: "carnitas", message_es: "Carnitas no están permitidas.", is_active: true },
  { day_type: "B", kind: "forbidden_term", term: "cochinita", message_es: "Cochinita no está permitida.", is_active: true },
];
const id = (day: "A" | "B", name: string) => {
  const f = foods.find((x) => x.day_type === day && x.name === name);
  if (!f) throw new Error(`fixture missing: ${day} ${name}`);
  return f.id;
};
const run = (day: "A" | "B", names: [("A" | "B"), string][], text = "") =>
  validateRecipe({ day, ingredientFoodIds: names.map(([d, n]) => id(d, n)), text, foods, rules });

test("valid Day A recipe passes", () => {
  assert.deepEqual(run("A", [["A", "Pechuga de Pollo"], ["A", "Espinacas"], ["A", "Mango"]], "Pechuga de pollo con espinacas y mango"), []);
});

test("valid Day B recipe passes", () => {
  assert.deepEqual(run("B", [["B", "Salmón"], ["B", "Espárragos"]], "Salmón con espárragos y mantequilla"), []);
});

test("rejects Salmón on Day A", () => {
  assert.ok(run("A", [["B", "Salmón"]]).some((v) => v.code === "wrong_day"));
  assert.ok(run("A", [["A", "Espinacas"]], "con salmón ahumado").some((v) => v.code === "forbidden"));
});

test("rejects fruit on Day B", () => {
  assert.ok(run("B", [["A", "Mango"]]).some((v) => v.code === "wrong_day"));
  assert.ok(run("B", [["B", "Huevos"]], "Huevos con papaya").some((v) => v.code === "fruit_on_b"));
});

test("rejects Aguacate (DON'T on both days)", () => {
  assert.ok(run("A", [["A", "Aguacate"]]).some((v) => v.code === "dont"));
  assert.ok(run("B", [["B", "Huevos"]], "Huevos con aguacate").some((v) => v.code === "dont_text"));
});

test("rejects carb + fat mix (fat item on A / fruit item on B)", () => {
  assert.ok(run("A", [["A", "Mango"], ["B", "Tocino"]]).some((v) => v.code === "wrong_day"));
  assert.ok(run("B", [["B", "Tocino"], ["A", "Manzana"]]).some((v) => v.code === "wrong_day"));
});

test("rejects mozzarella and panela on Day B", () => {
  assert.ok(run("B", [["B", "Huevos"]], "con queso mozzarella").some((v) => v.code === "forbidden"));
  assert.ok(run("B", [["B", "Huevos"]], "con panela").some((v) => v.code === "forbidden"));
});

const answer = (day: "A" | "B", names: [("A" | "B"), string][], text: string, warnedTerms: string[] = []) =>
  validateAnswer({ day, recommendedFoodIds: names.map(([d, n]) => id(d, n)), warnedTerms, text, foods, rules });

test("chat: warning about a forbidden food is allowed when the term is declared as warned", () => {
  const text = "Hoy no. El salmón va en Día B. Hoy ve por pechuga de pollo.";
  assert.deepEqual(answer("A", [["A", "Pechuga de Pollo"]], text, ["salmón"]), []);
  assert.ok(answer("A", [["A", "Pechuga de Pollo"]], text).some((v) => v.code === "forbidden"));
});

test("chat: recommending a food of the other day or a DON'T is rejected", () => {
  assert.ok(answer("A", [["B", "Salmón"]], "Cómete un salmón", ["salmón"]).some((v) => v.code === "wrong_day"));
  assert.ok(answer("B", [["B", "Huevos"]], "Huevos con papaya").some((v) => v.code === "fruit_on_b"));
});

test("Cebolla cruda is fine, Cebolla cocida is not", () => {
  assert.deepEqual(run("A", [["A", "Cebolla cruda"]], "cebolla cruda picada"), []);
  assert.ok(run("A", [["A", "Cebolla cruda"]], "cebolla cocida").some((v) => v.code === "dont_text"));
});

test("rejects carnitas and cochinita on Day B", () => {
  assert.ok(run("B", [["B", "Huevos"]], "Tacos de carnitas").some((v) => v.code === "forbidden"));
  assert.ok(run("B", [["B", "Huevos"]], "con cochinita pibil").some((v) => v.code === "forbidden"));
});

const post = (day: "A" | "B", names: [("A" | "B"), string][], text = "") =>
  validatePost({ day, foodIds: names.map(([d, n]) => id(d, n)), text, foods, rules });

test("wall: a valid Day A post passes", () => {
  assert.deepEqual(post("A", [["A", "Pechuga de Pollo"], ["A", "Mango"]], "¡Comida lista!"), []);
});

test("wall: a valid Day B post passes", () => {
  assert.deepEqual(post("B", [["B", "Huevos"]], "Desayuno de hoy"), []);
});

test("wall: a food from the other day blocks the post", () => {
  assert.ok(post("A", [["B", "Tocino"]]).some((v) => v.code === "wrong_day"));
  assert.ok(post("B", [["A", "Mango"]]).some((v) => v.code === "wrong_day"));
});

test("wall: forbidden foods in the text block the post", () => {
  assert.ok(post("A", [["A", "Espinacas"]], "con un poco de salmón").some((v) => v.code === "forbidden"));
  assert.ok(post("B", [], "huevos con aguacate").some((v) => v.code === "dont_text"));
  assert.ok(post("B", [], "y de postre papaya").some((v) => v.code === "fruit_on_b"));
});

test("wall: an unknown food id blocks the post", () => {
  assert.ok(validatePost({ day: "A", foodIds: ["no-existe"], text: "", foods, rules }).some((v) => v.code === "unknown_food"));
});

test("wall: repeated violations are reported once", () => {
  const v = post("A", [["A", "Espinacas"]], "salmón y más salmón");
  assert.equal(v.filter((x) => x.code === "forbidden").length, 1);
});
