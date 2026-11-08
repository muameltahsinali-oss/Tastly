# Database

Migrations: `supabase/migrations/0001_init.sql`, `0002_menu_functions.sql`. Apply with `npm run db:migrate` (tracked in `public._tastly_migrations`).

## Tables

| Table | Purpose | Key constraints |
|---|---|---|
| `restaurants` | Tenant root | `unique(owner_id)` (one per account), `unique(slug)` + slug pattern, at least one name, `default_locale ∈ locales`, `currency` ISO-4217 pattern, `whatsapp` digits, `maps_url` https only |
| `categories` | Menu sections | at least one name, `unique(id, restaurant_id)` for composite FKs, index `(restaurant_id, position)` |
| `products` | Menu items | price `numeric(14,3)` ≥ 0, ≤ 12 tags, composite FK `(category_id, restaurant_id) → categories ON DELETE SET NULL (category_id)` so a product can never point to another tenant's category and deleting a category never deletes products implicitly |
| `product_options` | Sizes (`variant`, absolute price) and add-ons (`addon`, extra price) | composite FK to product of same tenant, cascade |
| `analytics_events` | Raw guest events | enum type, random `visitor_id`/`session_id`, source/locale/device enums, query ≤ 100 chars; no IP / UA / cookies |
| `ai_usage` | AI calls: feature, model, tokens, latency, success | no prompt or response content |
| `ai_insight_reports` | Generated insights + the exact metrics snapshot they were based on | |
| `rate_limits` | Fixed-window counters | service role only |

## Row-Level Security
- `restaurants`: owner (`owner_id = auth.uid()`) select/insert/update/delete. Trigger `protect_restaurant_columns` stops owners from changing `plan` or `owner_id`.
- `categories`, `products`, `product_options`: `owns_restaurant(restaurant_id)` for all operations.
- `analytics_events`, `ai_insight_reports`: owner **read-only**; inserts by the server (service role).
- `ai_usage`: users read their own rows.
- `rate_limits`: no policies (service role only).
- `anon` has no table access at all. Public menus are served by the server with explicit columns.

## Functions
| Function | Security | Notes |
|---|---|---|
| `owns_restaurant(rid)` | definer, `search_path` pinned | used by policies |
| `save_product(rid, id, data, options)` | invoker | insert/update product and replace options atomically |
| `reorder_categories(rid, ids[])` / `reorder_products(rid, cat, ids[])` | invoker | positions follow array order |
| `delete_category(rid, id, delete_products)` | invoker | keep (move to uncategorized) or delete products |
| `import_products(rid, new_categories, items)` | invoker | AI/CSV import in one transaction; any invalid row rolls back everything |
| `analytics_report(rid, from, to, tz)` | invoker | totals, unique visitors, sessions, engaged sessions, by-day, products, categories, searches, sources, languages, devices |
| `rate_limit_hit(key, window, max)` | definer, revoked from client roles | |

## Storage
Bucket `menu-media` (public read, 5 MB, webp/jpeg/png). Write/delete policies require the first path segment to be a restaurant the user owns. All images are server re-encoded to WebP before upload.

## Indexes
`categories(restaurant_id, position)`, `products(restaurant_id, category_id, position)`, `product_options(product_id, kind, position)`, `analytics_events(restaurant_id, created_at desc)`, `analytics_events(restaurant_id, type, created_at desc)`, `ai_usage(user_id, created_at desc)`.

## Data retention
Analytics windows are capped by plan (`free` 30 days visible). Raw events are retained; add a scheduled purge (e.g. `pg_cron`) when volumes require it — see DEPLOYMENT.md.
