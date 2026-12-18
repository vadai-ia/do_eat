import { test } from "node:test";
import assert from "node:assert/strict";
import { destinationFor, homeFor, safePath } from "./auth-paths.ts";

test("each role has its home", () => {
  assert.equal(homeFor("admin"), "/admin");
  assert.equal(homeFor("user"), "/inicio");
});

test("safePath rejects external and protocol-relative targets", () => {
  for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "evil", "", null, undefined, 3]) assert.equal(safePath(bad), null);
  assert.equal(safePath("/recetas/1?x=2"), "/recetas/1?x=2");
});

test("a client never lands on the admin panel", () => {
  assert.equal(destinationFor("user", "/admin"), "/inicio");
  assert.equal(destinationFor("user", "/admin/clientes"), "/inicio");
  assert.equal(destinationFor("user", "/administracion"), "/administracion");
});

test("admins may follow next anywhere internal", () => {
  assert.equal(destinationFor("admin", "/admin/grupos"), "/admin/grupos");
  assert.equal(destinationFor("admin", "/inicio"), "/inicio");
});

test("root, auth pages and external targets go to the role's home", () => {
  for (const next of ["/", "/login", "/login?next=/admin", "/recuperar", "/auth/confirm", "//evil.com", "https://evil.com", null]) {
    assert.equal(destinationFor("admin", next), "/admin");
    assert.equal(destinationFor("user", next), "/inicio");
  }
});
