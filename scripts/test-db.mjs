// Database test: throwaway Postgres → stubs + every migration (new ones twice, they must be re-runnable) + seeds →
// supabase/tests/rls_smoke.sql. Fails on any SQL error, any "(unexpected)" notice, or any "(expect X) => Y"
// where Y does not match X. Never touches a Supabase project.
//
// Needs PostgreSQL 16 binaries (initdb, pg_ctl, psql): on PATH, or set PG_BIN to their folder.
// Run: npm run test:db
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const exe = (name) => {
  const ext = process.platform === "win32" ? ".exe" : "";
  const dirs = [process.env.PG_BIN, "C:/Program Files/PostgreSQL/16/bin", "/usr/lib/postgresql/16/bin", "/opt/homebrew/opt/postgresql@16/bin"].filter(Boolean);
  for (const d of dirs) if (existsSync(join(d, name + ext))) return join(d, name + ext);
  return name; // hope it is on PATH
};

const dir = mkdtempSync(join(tmpdir(), "doeat-pg-"));
const data = join(dir, "data");
const port = String(55000 + Math.floor(Math.random() * 4000));
let started = false;

function psqlFile(file, { stopOnError = true } = {}) {
  const args = ["-h", "localhost", "-p", port, "-U", "postgres", "-d", "t", "-q", "-At", "-F", " => ", "-f", file];
  if (stopOnError) args.unshift("-v", "ON_ERROR_STOP=1");
  const r = spawnSync(exe("psql"), args, { encoding: "utf8" });
  return { ok: r.status === 0, out: `${r.stdout}${r.stderr}` };
}

const failures = [];
try {
  execFileSync(exe("initdb"), ["-D", data, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C"], { stdio: "ignore" });
  execFileSync(exe("pg_ctl"), ["-D", data, "-o", `-p ${port}`, "-l", join(dir, "log.txt"), "-w", "start"], { stdio: "ignore" });
  started = true;
  execFileSync(exe("psql"), ["-h", "localhost", "-p", port, "-U", "postgres", "-c", "create database t"], { stdio: "ignore" });

  const migrations = readdirSync(join(root, "supabase/migrations")).filter((f) => f.endsWith(".sql")).sort();
  const seeds = readdirSync(join(root, "supabase/seed")).filter((f) => f.endsWith(".sql")).sort();
  const steps = [
    "supabase/tests/00_local_stubs.sql",
    ...migrations.map((f) => `supabase/migrations/${f}`),
    ...migrations.map((f) => `supabase/migrations/${f}`).filter((f) => f >= "supabase/migrations/20261203"), // re-runnable since hardening
    ...seeds.map((f) => `supabase/seed/${f}`),
  ];
  for (const f of steps) {
    const r = psqlFile(join(root, f));
    if (!r.ok) throw new Error(`${f} failed:\n${r.out}`);
  }

  const { out } = psqlFile(join(root, "supabase/tests/rls_smoke.sql"), { stopOnError: false });
  let checks = 0;
  for (const raw of out.split(/\r?\n/)) {
    const line = raw.replace(/^psql:[^:]*:\d+:\s*/, "").replace(/^NOTICE:\s*/, "").trim();
    if (!line) continue;
    if (/\bERROR\b/.test(line)) { failures.push(line); continue; }
    if (/\(unexpected\)/.test(line)) { failures.push(line); continue; }
    if (/\(expected\)/.test(line)) { checks++; continue; }
    const m = line.match(/\(.*?expect ([^):]+)[^)]*\) => (.*)$/);
    if (!m) continue;
    checks++;
    const want = m[1].trim();
    const got = m[2].trim();
    const gt = want.match(/^>\s*(-?\d+)$/);
    const ok = gt ? Number(got) > Number(gt[1]) : /^-?\d+$/.test(want) ? Number(got) === Number(want) : got === want;
    if (!ok) failures.push(`${line}   ← expected ${want}`);
  }
  if (checks < 40) failures.push(`only ${checks} checks ran; the smoke test probably stopped early`);
  console.log(`test:db: ${checks} checks, ${failures.length} failures`);
} catch (e) {
  failures.push(e instanceof Error ? e.message : String(e));
} finally {
  if (started) spawnSync(exe("pg_ctl"), ["-D", data, "stop", "-m", "fast"], { stdio: "ignore" });
  rmSync(dir, { recursive: true, force: true });
}

if (failures.length) {
  console.error(failures.map((f) => `✗ ${f}`).join("\n"));
  process.exit(1);
}
