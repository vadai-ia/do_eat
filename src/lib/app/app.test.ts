// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { pollData, pollOpen } from "./polls.ts";
import { parseGuide } from "./guide.ts";
import { buildShoppingList } from "./shopping.ts";

test("polls: options grouped per poll, votes counted per option", () => {
  const { optionsOf, counts } = pollData(
    [{ id: "o1", poll_id: "p1", label: "A" }, { id: "o2", poll_id: "p1", label: "B" }, { id: "o3", poll_id: "p2", label: "C" }],
    [{ poll_id: "p1", option_id: "o1", user_id: "u1" }, { poll_id: "p1", option_id: "o1", user_id: "u2" }, { poll_id: "p1", option_id: "o2", user_id: "u3" }],
  );
  assert.deepEqual(optionsOf.get("p1"), [{ id: "o1", label: "A" }, { id: "o2", label: "B" }]);
  assert.equal(optionsOf.get("p2")?.length, 1);
  assert.equal(counts.get("o1"), 2);
  assert.equal(counts.get("o2"), 1);
  assert.equal(counts.get("o3"), undefined);
});

test("polls: open/closed by flag and closing time", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  assert.equal(pollOpen({ is_closed: false, closes_at: null }, now), true);
  assert.equal(pollOpen({ is_closed: true, closes_at: null }, now), false);
  assert.equal(pollOpen({ is_closed: false, closes_at: "2026-12-18T11:59:00Z" }, now), false);
  assert.equal(pollOpen({ is_closed: false, closes_at: "2026-12-19T00:00:00Z" }, now), true);
});

test("guide: paragraphs and bullet lists", () => {
  assert.deepEqual(parseGuide("Hola\n\n- uno\n- dos\nFin\n- tres"), [
    { kind: "p", text: "Hola" },
    { kind: "ul", items: ["uno", "dos"] },
    { kind: "p", text: "Fin" },
    { kind: "ul", items: ["tres"] },
  ]);
  assert.deepEqual(parseGuide("  \r\n"), []);
});

test("shopping: distinct foods, recipes listed once, sections in order", () => {
  const pollo = { id: "f1", name: "Pollo", section: "proteina" };
  const mango = { id: "f2", name: "Mango", section: "frutas" };
  const espinaca = { id: "f3", name: "Espinacas", section: "verduras" };
  const { list, sections } = buildShoppingList([
    { recipe_id: "r1", foods: pollo }, { recipe_id: "r1", foods: mango },
    { recipe_id: "r2", foods: pollo }, { recipe_id: "r2", foods: espinaca },
    { recipe_id: "r2", foods: pollo }, { recipe_id: "r3", foods: null },
  ], new Map([["r1", "Pollo al mango"], ["r2", "Ensalada"]]));
  assert.equal(list.length, 3);
  assert.deepEqual(list.find((i) => i.id === "f1")?.recipes, ["Pollo al mango", "Ensalada"]);
  assert.deepEqual(sections, ["proteina", "verduras", "frutas"]);
});
