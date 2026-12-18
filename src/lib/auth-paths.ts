// Pure helpers for post-login redirects (no server imports, so they are unit-tested).

export type Role = "admin" | "user";

/** Where each role lands after signing in. */
export function homeFor(role: Role) {
  return role === "admin" ? "/admin" : "/inicio";
}

/** Internal path only (no "//host" or "https://"); anything else → null. */
export function safePath(next: unknown): string | null {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}

/** `next` if this role may open it, otherwise the role's home. Auth pages never count as a destination. */
export function destinationFor(role: Role, next: unknown) {
  const path = safePath(next);
  const authPage = path && ["/login", "/recuperar", "/auth"].some((p) => path === p || path.startsWith(`${p}/`) || path.startsWith(`${p}?`));
  if (!path || path === "/" || authPage) return homeFor(role);
  if (role !== "admin" && (path === "/admin" || path.startsWith("/admin/"))) return homeFor(role);
  return path;
}
