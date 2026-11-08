# Product requirements

## Vision
A restaurant owner with no technical knowledge publishes a professional bilingual digital menu in **under five minutes**, keeps it current with voice/photo AI, and learns what guests look at.

## Decisions (2026-11-08)
| Topic | Decision |
|---|---|
| Backend | Supabase (Postgres + RLS, Auth, Storage) |
| AI | Google Gemini for extraction, vision, translation, copy and insights |
| Speech-to-text | Local-first in the browser (Web Speech API; on-device Whisper fallback). No paid STT API. |
| Billing | Plan tiers with enforced limits; **no payment provider yet** (plans set by an operator) |
| Ordering | **WhatsApp order hand-off** only: guests build a cart and send it to the restaurant's WhatsApp. No payments, no stored orders. |
| Public URL | `/{ar|en}/m/{slug}` canonical, `/m/{slug}` short link (redirects to the default language) |
| Tenancy | One restaurant per account (schema enforces `unique(owner_id)`; can be relaxed later) |

## Personas
- **Owner** (primary): mobile-first, Arabic-first, low technical skill.
- **Guest**: scans a QR on a slow mobile connection, wants to find a dish fast in their language.

## Core journeys
1. **Register → onboarding wizard (5 steps) → publish** — business info, languages & currency, template, first products (manual / photo / voice, skippable), publish with link + QR. Progress persists in `restaurants.onboarding_step` and resumes.
2. **Menu management** — categories & products CRUD, drag-to-reorder, bulk actions, filters, duplicate, variants/sizes, add-ons, tags, availability, featured, photos, CSV import/export.
3. **AI product entry** — voice → transcript → structured extraction → review table → atomic import; photo/PDF of a menu → same review flow; single dish photo → name/description/tags suggestion (never a price).
4. **AI assistant in the editor** — improve/write description, translate, suggest category/tags, standardize name, check issues + duplicates. Every change is reviewable and undoable; nothing saves until the owner clicks Save.
5. **Design** — four templates (Minimal Editorial, Modern Vibrant, Luxury Dark, Classic Heritage), accent color, image/compact/featured toggles, live mobile/desktop preview. Switching never touches menu data.
6. **Share** — links per language, QR (PNG/SVG, QR-attributed), printable table card, WhatsApp share.
7. **Analytics** — menu views, unique visitors, product/category views, engagement rate, daily traffic, top/least viewed products, searches, sources (QR/direct/share/referral), languages, devices, WhatsApp order intents. Ranges: today / 7d / 30d / custom.
8. **AI insights** — grounded in the aggregated snapshot; facts vs hypotheses labeled; ungrounded numeric claims removed automatically; no revenue claims; refuses with an honest message below 15 menu views.

## Non-functional
- Arabic + English with full RTL/LTR from day one (UI chrome and content).
- Mobile-first; no horizontal overflow at 360–1440px.
- Public menu cached and invalidated on every change; fast on slow connections.
- WCAG 2.1 AA intent: labeled controls, focus states, keyboard reordering, reduced motion.
- Privacy: no cookies, IPs or user agents stored for analytics; random visitor/session ids only.

## Out of scope (for now)
Online payments, order management, multi-restaurant accounts, staff roles, custom domains, paid subscription checkout.
