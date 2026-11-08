# Architecture

```
src/
  app/
    [locale]/                 Root layout per locale (html lang/dir) — ar | en
      page.tsx                Landing
      (auth)/                 login · signup · forgot-password · reset-password
      onboarding/             5-step wizard
      dashboard/              overview · menu · import · design · share · analytics · insights · settings · account
      m/[slug]/               Public menu (cached data, streamed)
      dev/templates/          Dev-only template QA with sample content (404 in production)
    m/[slug]/route.ts         Short link → default-language menu
    auth/confirm/route.ts     Email confirm / recovery / OAuth callback (token_hash + PKCE)
    api/events/route.ts       Public analytics ingestion (beacon)
    api/ai/extract/route.ts   Voice-transcript / image / PDF → review draft (multipart)
  proxy.ts                    Locale prefixing, Supabase session refresh, optimistic redirects
  server/                     Server-only code (never imported by client bundles)
    auth.ts                   Data Access Layer: getSessionUser / requireRestaurant / assertRestaurant
    result.ts                 ActionResult + error mapping
    actions/                  Server Actions (auth, restaurant, menu, ai, insights)
    ai/                       provider.ts (interface) · gemini.ts · service.ts (gateway) · features.ts (prompts)
    analytics/                ingest.ts · report.ts · insights.ts
    menu/                     public.ts (cached public reads) · owner.ts · cache.ts (tags) · import.ts
    media.ts                  Upload validation + re-encode + storage
    rate-limit.ts             Postgres-backed fixed-window limiter
  features/                   UI by feature (client components)
    public-menu/              engine.tsx (shared behavior) · shared.tsx (sheets/cart) · tracker.ts · order.ts
    templates/                editorial · vibrant · luxury · heritage · registry · catalog · sample-menu
    menu/ import/ design/ share/ analytics/ onboarding/ settings/ restaurant/ dashboard/ auth/
  lib/                        Pure, framework-free logic (unit tested): money, slug, validation, csv,
                              analytics, ai/extraction, ai/insights, text-match, color, env, plans
  i18n/                       config, typed dictionaries (ar/en), client provider, formatters
supabase/migrations/          SQL schema, RLS, functions, storage policies
```

## Key decisions

**Locale in the URL (`/ar`, `/en`) as the root layout segment.** With Cache Components, a URL root param (`next/root-params`) keeps `<html lang dir>` static and cacheable; a cookie would force every page dynamic. The proxy redirects unprefixed URLs using the cookie or `Accept-Language`.

**Own typed i18n instead of a library.** Two dictionaries share one TypeScript type (missing keys are compile errors; a unit test checks placeholder parity). Server components call `getMessages(locale)`; client components read a context.

**Data Access Layer + RLS (defense in depth).** Every action resolves the user from the session (`assertRestaurant`) and never trusts ids for ownership. Every table has RLS keyed on `owns_restaurant(restaurant_id)`; composite foreign keys guarantee a product's category belongs to the same restaurant. Multi-row writes go through `SECURITY INVOKER` SQL functions so they're atomic **and** still RLS-checked.

**Service role is narrowly scoped.** Used only for: public menu reads (explicit column allow-lists, no `select *`), analytics inserts after validation, rate limiting, AI usage logging, insight report storage, slug availability (boolean only).

**Public menu caching.** `getPublicMenu(slug)` is a `'use cache'` function tagged `menu-slug:{slug}` and `menu:{restaurantId}`; every mutating Server Action calls `updateTag` so owners see changes immediately. The page shell prerenders; data streams inside `<Suspense>`.

**Templates are presentation only.** `MenuProvider` (engine) owns search, scroll-spy navigation, product sheet, cart, language switch, sharing and analytics. Each template is a pure layout component styled through `--m-*` CSS variables, so switching templates never changes data or behavior. Shared sheets portal into the template root to inherit its variables.

**AI gateway.** Feature code calls `runAi()`, which enforces configuration, per-user rate limits, per-plan daily quotas, timeouts, bounded retries with backoff and usage logging. Providers implement one interface (`generateJson`), so a different vendor can be added without touching features. Model output is always schema-validated and post-processed by pure functions before reaching the UI, and never written to the database without the user's review.

**Uploads.** Magic-byte sniffing (client MIME ignored), size caps, `sharp` re-encode to WebP (strips EXIF/GPS, neutralizes polyglots, pixel-limit against decompression bombs), stored under `{restaurant_id}/…` with storage RLS.

**Analytics.** Client tracker batches events via `sendBeacon` with random visitor/session ids (localStorage/sessionStorage). The ingest route validates, rate-limits by hashed IP (daily-rotating salt) and visitor, verifies the restaurant is published, and drops product/category ids that don't belong to it. Aggregation is a single SQL function (`analytics_report`) under RLS; derived metrics live in `lib/analytics.ts`.

## Request flow (example: save product)
1. Client editor builds FormData (payload JSON + optional image) → `saveProductAction`.
2. Action: `assertRestaurant()` → zod `productSchema` → category ownership check → plan quota → `save_product` RPC (atomic product + options) → image processed & uploaded → `updateTag(menu:{id})`.
3. Returns `ActionResult`; client toasts and `router.refresh()`.

## Security headers
`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy` (microphone self only), HSTS. Server Action body limit 9 MB; AI route checks `content-length` (≤10 MB).
