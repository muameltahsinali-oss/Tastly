# Tastly — AI-powered digital menus

Tastly lets restaurants, cafés and bakeries publish a bilingual (Arabic/English, RTL/LTR) digital menu with a QR code in minutes, add products by **voice**, **photo/PDF** or by hand, and understand guest behaviour through privacy-conscious analytics explained by an AI analyst.

> Status: see [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) for what is verified, what awaits credentials, and what is not built yet.

## Stack

| Layer | Choice |
|---|---|
| App | Next.js 16 (App Router, Cache Components, Turbopack), React 19, TypeScript strict |
| UI | Tailwind CSS v4 design tokens, Radix primitives, lucide icons, custom SVG charts |
| Data | Supabase (Postgres + Row-Level Security, Auth, Storage) |
| AI | Google Gemini (server-side only) via a provider-agnostic gateway |
| Speech-to-text | Local-first: browser speech recognition, fallback to on-device Whisper (transformers.js) |
| Tests | Vitest (unit + integration), Playwright (E2E, mobile/tablet/desktop) |

## Quick start

```bash
npm install
cp .env.example .env.local      # then fill in values (see below)
npm run db:migrate              # applies supabase/migrations/*.sql to SUPABASE_DB_URL
npm run dev                     # http://localhost:3000
```

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Public anon key (RLS-protected) |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Server only: public menu reads, analytics ingestion, rate limiting, AI usage log |
| `SUPABASE_DB_URL` | for migrations/tests | Postgres connection string (session pooler) |
| `NEXT_PUBLIC_SITE_URL` | yes in prod | Canonical origin used for QR codes, emails, SEO |
| `GEMINI_API_KEY` | for AI features | Without it AI features show "not configured"; everything else works |
| `GEMINI_MODEL` / `GEMINI_FAST_MODEL` | no | Defaults `gemini-3.6-flash` / `gemini-3.5-flash-lite` |
| `AI_TIMEOUT_MS` | no | Default 60000 |
| `ANALYTICS_TIMEZONE` | no | Default `Asia/Baghdad` |
| `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` | no | `true` after enabling Google in Supabase Auth |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm run typecheck` | Route type generation + `tsc --noEmit` |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm test` | Unit tests |
| `npm run test:integration` | Integration tests against a real Supabase project (skipped without credentials) |
| `npm run test:e2e` | Playwright journeys (needs `npx playwright install chromium` once) |
| `npm run test:all` | typecheck + lint + unit + integration + build |
| `npm run db:migrate` | Apply SQL migrations |
| `npm run db:seed-demo` | Create 4 published demo restaurants (one per template); credentials go to `demo-accounts.local.md` (git-ignored). Re-running resets them and rotates passwords |

## Documentation

- [Product requirements](docs/PRODUCT_REQUIREMENTS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database](docs/DATABASE.md)
- [AI integration](docs/AI_INTEGRATION.md)
- [Testing](docs/TESTING.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Implementation status](docs/IMPLEMENTATION_STATUS.md)
