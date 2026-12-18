import "server-only";
import { previewTables, type Row } from "./preview-data";

// DEV-ONLY preview: lets you open the admin panel before a Supabase project exists.
// Reads come from sample data (preview-data.ts) with basic filters; every write fails with a clear message.
// Never active in production.

export const PREVIEW_USER_ID = "u-admin";
// The client app (/inicio …) shows this sample client in preview mode.
export const PREVIEW_CLIENT_ID = "u-ana";
const WRITE_ERROR = { message: "Modo vista previa: son datos de ejemplo. Configura Supabase en .env.local para guardar cambios." };

export function isPreviewMode() {
  return process.env.NODE_ENV !== "production"
    && !(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}

type Result = { data: unknown; error: { message: string } | null; count: number | null };
type Filter = (r: Row) => boolean;

const cmp = (a: unknown, b: unknown) => {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  return typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "es");
};

class PreviewQuery implements PromiseLike<Result> {
  private write = false;
  private one = false;
  private head = false;
  private filters: Filter[] = [];
  private sorts: { col: string; asc: boolean }[] = [];
  private max: number | null = null;

  constructor(private table: string) {}

  select(_cols?: string, opts?: { head?: boolean }) { if (opts?.head) this.head = true; return this; }
  insert() { this.write = true; return this; }
  update() { this.write = true; return this; }
  upsert() { this.write = true; return this; }
  delete() { this.write = true; return this; }
  single() { this.one = true; return this; }
  maybeSingle() { this.one = true; return this; }

  eq(col: string, v: unknown) { this.filters.push((r) => r[col] === v); return this; }
  neq(col: string, v: unknown) { this.filters.push((r) => r[col] !== v); return this; }
  in(col: string, vs: unknown[]) { this.filters.push((r) => vs.includes(r[col])); return this; }
  gte(col: string, v: unknown) { this.filters.push((r) => cmp(r[col], v) >= 0 && r[col] != null); return this; }
  gt(col: string, v: unknown) { this.filters.push((r) => cmp(r[col], v) > 0 && r[col] != null); return this; }
  lte(col: string, v: unknown) { this.filters.push((r) => cmp(r[col], v) <= 0 && r[col] != null); return this; }
  lt(col: string, v: unknown) { this.filters.push((r) => cmp(r[col], v) < 0 && r[col] != null); return this; }
  /** Supports the search used in Clientes: "full_name.ilike.%q%,email.ilike.%q%". */
  or(expr: string) {
    const parts = expr.split(",").map((p) => p.match(/^(\w+)\.ilike\.%(.*)%$/)).filter(Boolean) as RegExpMatchArray[];
    if (parts.length) this.filters.push((r) => parts.some(([, col, q]) => String(r[col] ?? "").toLowerCase().includes(q.toLowerCase())));
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }) { this.sorts.push({ col, asc: opts?.ascending !== false }); return this; }
  limit(n: number) { this.max = n; return this; }

  private result(): Result {
    if (this.write) return { data: null, error: WRITE_ERROR, count: null };
    let rows = (previewTables()[this.table] ?? []).filter((r) => this.filters.every((f) => f(r)));
    if (this.sorts.length) {
      rows = [...rows].sort((a, b) => {
        for (const s of this.sorts) {
          const c = cmp(a[s.col], b[s.col]);
          if (c) return s.asc ? c : -c;
        }
        return 0;
      });
    }
    const count = rows.length;
    if (this.max !== null) rows = rows.slice(0, this.max);
    if (this.head) return { data: null, error: null, count };
    if (this.one) return { data: rows[0] ?? null, error: null, count };
    return { data: rows, error: null, count };
  }

  then<A = Result, B = never>(ok?: ((v: Result) => A | PromiseLike<A>) | null, fail?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve(this.result()).then(ok, fail);
  }
}

export function createPreviewClient() {
  const storageBucket = {
    upload: async () => ({ data: null, error: WRITE_ERROR }),
    remove: async () => ({ data: null, error: WRITE_ERROR }),
    createSignedUrl: async () => ({ data: null, error: null }),
  };
  return {
    from: (table: string) => new PreviewQuery(table),
    rpc: async () => ({ data: null, error: WRITE_ERROR }),
    storage: { from: () => storageBucket },
    auth: {
      getClaims: async () => ({ data: { claims: { sub: PREVIEW_USER_ID } }, error: null }),
      signInWithPassword: async () => ({ data: null, error: WRITE_ERROR }),
      signOut: async () => ({ error: null }),
      resetPasswordForEmail: async () => ({ data: null, error: WRITE_ERROR }),
      updateUser: async () => ({ data: null, error: WRITE_ERROR }),
      verifyOtp: async () => ({ data: null, error: WRITE_ERROR }),
      exchangeCodeForSession: async () => ({ data: null, error: WRITE_ERROR }),
    },
  };
}
