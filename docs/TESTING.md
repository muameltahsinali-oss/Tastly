# Testing

| Suite | Command | Needs | Covers |
|---|---|---|---|
| Unit | `npm test` | nothing | price parsing, slugs, validation schemas, AI extraction parsing & duplicate detection, import payloads, analytics math & time zones, insight grounding, CSV mapping & formula-injection, WhatsApp cart/messages, search normalization, event sanitization, upload sniffing, i18n key/placeholder parity |
| Integration | `npm run test:integration` | Supabase test project (+ Gemini for the live AI test) | RLS tenant isolation (read/update/delete/insert/RPC/storage), plan/owner protection, atomic `save_product` / `import_products` rollback, category deletion semantics, `analytics_report` aggregation, client write denial |
| E2E | `npm run test:e2e` | Chromium (`npx playwright install chromium`); journeys need Supabase (+ Gemini for B/C) | 4 templates × ar/en on mobile/tablet/desktop: no horizontal overflow, RTL/LTR, search, product sheet & variants, cart totals; landing language switch; auth redirect; API rejection; Journeys A (onboarding→publish→public menu, resume after reload), B (voice/typed transcript import), C (image import), D (real events → dashboard), E (template switch keeps data, both languages), F (tenant isolation via UI) |

Use a **dedicated test Supabase project** — tests create and delete users and rows. Put its keys in `.env.test` (takes precedence over `.env.local`).

Suites that cannot run because credentials are missing are reported as **skipped** with the reason; they are never faked or mocked to pass.

Run everything before release:

```bash
npm run test:all
npm run test:e2e
```
