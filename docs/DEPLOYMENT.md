# Deployment

## 1. Supabase
1. Create a project (region close to Iraq, e.g. Frankfurt).
2. Copy URL, anon key, service-role key, and the session-pooler connection string into the host's env and `.env.local`.
3. `npm run db:migrate`.
4. **Auth → URL configuration**: Site URL = `NEXT_PUBLIC_SITE_URL`; add `https://<domain>/auth/confirm` to redirect URLs.
5. **Auth → Email templates** (recommended token-hash flow, works across devices):
   - Confirm signup: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/ar/onboarding`
   - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/ar/reset-password`
   (Default templates also work through the PKCE `code` flow when opened in the same browser.)
6. **Auth → SMTP**: configure a real SMTP provider for production (Supabase's built-in sender is rate-limited and for testing only).
7. Optional Google sign-in: enable the provider, then set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.

## 2. Gemini
Create a key at https://aistudio.google.com/apikey, restrict it to the Generative Language API, set `GEMINI_API_KEY`. Set billing alerts in Google Cloud.

## 3. Hosting (Vercel recommended)
- Framework preset: Next.js. Node ≥ 20.9.
- Env vars from `.env.example` (never expose `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` as `NEXT_PUBLIC_*`).
- `NEXT_PUBLIC_SITE_URL=https://<your-domain>` — QR codes encode this origin; set it **before** printing QR codes.
- `/api/ai/extract` sets `maxDuration = 120`; ensure the plan allows it.
- `sharp` is used server-side (prebuilt binaries for linux-x64 are installed automatically).

## 4. After deploy
- Visit `/ar` and `/en`, sign up, finish onboarding, open the public menu, scan the QR.
- Check `ai_usage` rows appear after an AI action.
- Monitor Supabase table sizes (`analytics_events`). For long-term retention, schedule:
  `delete from analytics_events where created_at < now() - interval '400 days';` (pg_cron).

## Operations
- Change a plan: `update restaurants set plan = 'pro' where slug = '…';` (service role / SQL editor).
- Rotate keys: update env, redeploy; the service-role key also salts IP hashes for rate limiting (rotation simply resets limiter keys).
