/**
 * Applies supabase/migrations/*.sql in order to SUPABASE_DB_URL, once each.
 * Usage: npm run db:migrate
 * Each migration runs in a transaction; applied files are tracked in public._tastly_migrations.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local", quiet: true });

const url = process.env.SUPABASE_DB_URL;
if (!url || url.includes("PUT-NEW-PASSWORD-HERE") || url.includes("[YOUR-PASSWORD]")) {
  console.error("SUPABASE_DB_URL is not set or still contains the password placeholder (see .env.example).");
  process.exit(1);
}

const sql = postgres(url, { max: 1, onnotice: () => {}, prepare: false });
const dir = join(process.cwd(), "supabase", "migrations");

async function main() {
  await sql`create table if not exists public._tastly_migrations (name text primary key, applied_at timestamptz not null default now())`;
  const applied = new Set((await sql<{ name: string }[]>`select name from public._tastly_migrations`).map((r) => r.name));
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    if (applied.has(file)) {
      console.log(`✓ ${file} (already applied)`);
      continue;
    }
    const body = readFileSync(join(dir, file), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`insert into public._tastly_migrations (name) values (${file})`;
    });
    console.log(`→ ${file} applied`);
  }
  // The tracking table is internal; keep it away from the API roles.
  await sql`alter table public._tastly_migrations enable row level security`;
}

main()
  .then(() => sql.end())
  .catch(async (e) => {
    console.error("Migration failed:", e instanceof Error ? e.message : e);
    await sql.end();
    process.exit(1);
  });
