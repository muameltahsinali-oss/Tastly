# Implementation status

_Last updated: 2026-11-08_

Legend: ✅ implemented & verified · 🔑 implemented, awaiting external credentials to verify end-to-end · 🟡 partial · ⛔ not implemented

**Environment at time of writing:** no `.env.local` (no Supabase project, no Gemini key). Everything that only needs code/browser was verified; everything touching the database or AI is implemented and covered by tests that are **skipped** until credentials are added.

## Verification run
| Check | Result |
|---|---|
| `tsc --noEmit` (strict) | ✅ pass |
| ESLint (`--max-warnings=0`) | ✅ pass |
| Unit tests (Vitest) | ✅ 71 / 71 pass |
| Integration tests (Supabase RLS, RPCs, analytics, live Gemini) | 🔑 15 written, skipped — no credentials |
| E2E (Playwright, mobile/tablet/desktop) | ✅ 33 pass, 3 skipped (need Supabase); journeys A–F written, skipped — no credentials |
| Production build (`next build`) | ✅ pass (static auth/landing, partial prerender dashboard & menu) |

## Features
| Area | Status | Notes |
|---|---|---|
| Registration, login, logout, password reset, email confirmation | 🔑 | Supabase Auth; confirm/recovery via `/auth/confirm` (token-hash + PKCE). UI verified visually. |
| Google sign-in | 🔑 | Behind `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED`; requires provider setup in Supabase |
| Onboarding wizard (5 steps, persisted, resumable, back navigation) | 🔑 | E2E journey A covers it |
| Restaurant profile, logo/cover upload, slug availability | 🔑 | Uploads validated by magic bytes and re-encoded with sharp |
| Categories CRUD, reorder, hide, delete (keep/delete products) | 🔑 | Atomic SQL functions; integration tests written |
| Products CRUD, duplicate, variants, add-ons, tags, availability, featured, photo | 🔑 | |
| Bulk actions, filters, search, drag-and-drop (pointer + keyboard) | 🔑 | |
| CSV import/export (formula-injection safe, Arabic BOM) | ✅ logic / 🔑 import commit | |
| Four templates (Editorial, Vibrant, Luxury, Heritage) | ✅ | Verified in ar/en on 3 viewports, no overflow, product sheet, variants |
| Template switching preserves data | ✅ by design / 🔑 E2E journey E | Templates are presentation-only over one data model |
| Public menu: search, category nav + scroll spy, product details, language switch, share, SEO/OG/JSON-LD | ✅ (sample data) / 🔑 (real data) | Cached with tag invalidation |
| WhatsApp order hand-off | ✅ | Cart math + message unit-tested; E2E cart totals |
| QR codes (PNG/SVG, QR-attributed URL), printable table card | ✅ generation / 🔑 in dashboard | |
| Arabic/English + RTL/LTR across app and menus | ✅ | Typed dictionaries, parity test |
| Voice → products (browser STT, on-device Whisper fallback) | 🔑 | STT is local; extraction needs Gemini. Live mic not testable headless; E2E uses the typed transcript path |
| Image/PDF → products with review table | 🔑 | Needs Gemini |
| Dish photo → name/description/tags (no price) | 🔑 | Needs Gemini |
| AI assistant in product editor (reviewable + undo) | 🔑 | Needs Gemini |
| Duplicate detection | ✅ | Arabic-aware fuzzy matching, unit-tested |
| Analytics collection (privacy-conscious beacons) | ✅ client & validation / 🔑 storage | |
| Analytics dashboard (KPIs, comparisons, daily chart, top/least, categories, searches, sources, languages, devices, WhatsApp intents, ranges) | ✅ math / 🔑 data | |
| AI business insights (grounded, fact vs hypothesis, history) | ✅ grounding logic / 🔑 generation | Ungrounded numeric claims auto-removed |
| Plans & limits (products, AI/day, analytics window) | 🔑 | Enforced server-side; **no payment provider** (by decision) |
| Account settings (name, password, usage meters) | 🔑 | |
| Tenant isolation (RLS + DAL + composite FKs + storage policies) | 🔑 | 12 integration assertions written |
| Rate limiting (events, AI) | 🔑 | Postgres-backed |
| Security headers, upload hardening, open-redirect protection | ✅ | |

## Not implemented / known gaps
- ⛔ Online payments and subscription checkout (deliberately out of scope; plans are operator-assigned).
- ⛔ Category images upload UI (schema supports `image_path`; not exposed in UI yet).
- ⛔ Multiple restaurants per account, staff roles.
- 🟡 Content-Security-Policy header not set (Next inline runtime needs nonce setup); other headers are.
- 🟡 Analytics raw-event retention job is documented (pg_cron) but not scheduled.
- 🟡 Hand-written `database.types.ts`; regenerate with the Supabase CLI once the project exists and diff.

## To finish verification (needs you)
1. Create a Supabase project and fill `.env.local` (see README); run `npm run db:migrate`.
2. Add `GEMINI_API_KEY`.
3. Run `npm run test:integration` and `npm run test:e2e` (use a test project — tests create/delete users).
