# Implementation status

_Last updated: 2026-11-19_

Legend: ✅ implemented & verified · 🔑 implemented, awaiting a reachable database to verify end-to-end · 🟡 partial · ⛔ not implemented

**Environment:** Supabase project restored on 2026-11-19 after being paused; migrations `0001`–`0003` applied (`0003_orders_accounting.sql` on 2026-11-19). Gemini verified live (2026-11-13). Demo restaurants re-seeded with cashier, stock and sales data.

## Verification run (2026-11-19)
| Check | Result |
|---|---|
| `tsc --noEmit` (strict) | ✅ pass |
| ESLint (`--max-warnings=0`) | ✅ pass |
| Unit tests (Vitest) | ✅ 83 / 83 pass (new: PIN hashing, signed cashier sessions, profit & loss math, dish costing, unit conversion, font stacks, date formatting) |
| Integration tests (Supabase) | ✅ 23 / 23 pass against the real project: 12 tenancy/menu + 11 new in `tests/integration/orders.test.ts` (DB-side pricing, numbering, rejection of unavailable/foreign items, stock deduction by recipe, discount limits, refunds, weighted-average purchases, stock write protection, P&L aggregate, tenant isolation, function grants) |
| Production build (`next build`) | ✅ pass |
| Visual QA | ✅ cashier board / new order / payment / finance / stock / staff screens and all four templates checked at desktop and phone width via `/dev/screens` and `/dev/templates` (dev-only, mock data) |

## Features
| Area | Status | Notes |
|---|---|---|
| Registration, login, logout, password reset, email confirmation | ✅ | Supabase Auth; confirm/recovery via `/auth/confirm` |
| Google sign-in | 🔑 | Behind `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED`; requires provider setup in Supabase |
| Onboarding wizard (5 steps, persisted, resumable) | ✅ | |
| Restaurant profile, logo/cover upload, slug availability | ✅ | Uploads validated by magic bytes and re-encoded with sharp |
| Categories & products CRUD, variants, add-ons, bulk actions, drag-and-drop, CSV | ✅ | |
| Four templates (Editorial, Vibrant, Luxury, Heritage) | ✅ | Arabic now renders in the intended Arabic faces (next/font fallback aliases removed via `fontStack`); Vibrant palette and photo-less placeholders refined |
| Public menu: search, category nav, product details, language switch, share, SEO | ✅ | |
| WhatsApp order hand-off | ✅ | |
| **Guest QR ordering → cashier** | 🔑 | Cart sends to `/api/orders` when the owner enables it (Staff page). Prices recomputed in SQL, 10 orders / 10 min per IP, guest sees live status (received → preparing → ready) by order token; `?table=` prefill for per-table QR codes |
| **Cashier screen** `/{locale}/pos/{slug}` | 🔑 | Owner session or cashier PIN (scrypt, 5-try lockout, signed 14 h cookie). Live board polled every 4 s with sound alert for QR orders, new-order screen with options, table & note, pay now or later, cash/card/other, discount, change calculator, cancel with refund |
| **Orders history** | 🔑 | Paginated, source/status/payment, cashier name |
| **Profit & loss** | 🔑 | Sales (paid orders − discounts), cost of ingredients at sale time, gross/net profit and margins, daily chart, statement, profit by dish, payment methods, expenses by category, low-stock alerts |
| **Expenses** | 🔑 | Monthly view, categories, add/edit/delete |
| **Stock** | 🔑 | Ingredients with units, alert levels, value; purchases (weighted-average cost), counts, waste; movements log; sales deduct stock automatically from recipes; refunds return it. Stock/cost can only change through recorded movements |
| **Dish costing (recipes)** | 🔑 | Recipe editor per dish with live cost and margin; low-margin flags |
| **Staff (cashiers)** | 🔑 | Up to 20 cashiers, PIN reset, enable/disable, lockout indicator, cashier link |
| Voice / image / PDF → products, AI assistant, AI insights | ✅ | Gemini verified live |
| Analytics dashboard | ✅ | Now also logs `order_placed` |
| Plans & limits | ✅ | No payment provider (by decision) |
| Tenant isolation (RLS + DAL + composite FKs) | ✅ / 🔑 new tables | New tables: owner RLS; order/stock functions are service-role only |
| Demo data | 🔑 | Upscale demos (Dar Al Yasmin, Saffron Social, Atelier 1925, Maison Noir) with cashier PINs, pantry, recipes, a month of simulated orders, expenses and live board orders — `npm run db:seed-demo` |

## Not implemented / known gaps
- ⛔ Online payments and subscription checkout (deliberately out of scope).
- ⛔ Card terminal / fiscal printer integration and printed receipts (cashier records the method only).
- ⛔ Multiple restaurants per account; staff roles beyond "cashier".
- 🟡 Cashier board uses polling (4 s), not websockets.
- 🟡 Content-Security-Policy header not set (needs nonce setup); other headers are.
- 🟡 Hand-written `database.types.ts`; regenerate with the Supabase CLI and diff.

## Release 2026-11-19 (cashier + accounting)
Done: migration `0003` applied, integration tests green, demos re-seeded (30 days of history; net margins 18–30 % over 30 days), deployed to Railway. Live checks: four demo menus, cashier sign-in, guest QR order → cashier queue → live status on the guest's phone (verified locally against the real database), finance pages behind login, dev pages 404, cashier feed 401 without a session.

Still to check by hand: signing in as a demo owner and as a cashier (credentials in `demo-accounts.local.md`), then using the board, payments and the finance pages with real data.

**Email links (fixed 2026-11-19).** Supabase's Site URL was still `http://localhost:3000` and the live domain wasn't on its redirect allow-list, so reset/confirm links were sent to the Site URL root. The app now finishes such links wherever they land: `#access_token` / `#error` hashes are handled client-side (`AuthLinkHandler`), `?code=` on `/` is forwarded to `/auth/confirm`, and recovery always opens `/{locale}/reset-password`. Supabase dashboard updated (Authentication → URL Configuration): Site URL `https://web-production-0f78d.up.railway.app`; Redirect URLs `https://web-production-0f78d.up.railway.app/**` and `http://localhost:3000/**`. Reset emails now use the implicit flow (link lands on `/{locale}/reset-password` with the session in the hash), so they work on any device or browser, not only the one that requested them. Verified live with a demo account.

Note: Supabase free projects pause after inactivity. If the site shows errors after a quiet period, restore the project in the Supabase dashboard.
