# AI integration

## Providers
| Capability | Provider | Where it runs |
|---|---|---|
| Menu extraction from transcript | Gemini (`GEMINI_MODEL`, default `gemini-3.6-flash`) | server |
| Menu extraction from images / PDF | Gemini multimodal (inline images ≤ 2400px JPEG, or one PDF) | server |
| Dish photo → name/description/tags | Gemini (`GEMINI_FAST_MODEL`, default `gemini-3.5-flash-lite`) | server |
| Editor assistant (describe, translate, tags, category, naming, checks) | Gemini fast model | server |
| Business insights | Gemini default model | server |
| Speech-to-text | **Browser** SpeechRecognition (`ar-IQ` / `en-US`, live interim text) → fallback **on-device Whisper** (`onnx-community/whisper-base`, q8, Web Worker, ~80 MB cached once) | client |

Note: Chrome's built-in SpeechRecognition uses Google's speech service; the Whisper path is fully on-device. Users can switch engines in the UI.

Model ids are configurable; check https://aistudio.google.com/docs/models before changing defaults (as of 2026-11-08, `gemini-2.5-*` is deprecated).

## Gateway (`src/server/ai/service.ts`)
`runAi(ctx, request)`:
1. `aiNotConfigured` (503) when `GEMINI_API_KEY` is missing — UI shows a clear message, nothing pretends to work.
2. Rate limit: 12 requests/minute/user (Postgres limiter).
3. Daily quota per plan (`lib/plans.ts`): free 30, pro 300, business 2000.
4. Timeout (`AI_TIMEOUT_MS`), up to 3 attempts with exponential backoff for retryable errors (429/5xx/invalid JSON).
5. Usage row in `ai_usage` (tokens, latency, success, error code — no content).
6. Errors map to stable keys: `aiFailed`, `aiQuota`, `rateLimited`, `aiNotConfigured`.

Structured output uses `responseMimeType: application/json` + `responseJsonSchema`. Output is then validated with zod; failures surface as `aiFailed`, never as partial data.

## Trust boundaries
- **Extraction** (`lib/ai/extraction.ts`): prices are re-parsed from the literal `price_text` with our parser (Arabic-Indic digits, `7.500`, `7 آلاف`); a model number contradicting the text is discarded. Categories are fuzzy-matched to existing ones. Duplicates (Arabic-normalized Levenshtein ≥ 0.86) are flagged and excluded by default. Missing price / low confidence are flagged; items without a price cannot be imported. Import is one atomic RPC after the user reviews and edits.
- **Photo suggestions** never include a price and only describe visible attributes.
- **Assistant**: the action keeps only the fields relevant to the requested operation; suggestions are applied to the form with an undo stack and are not persisted until Save.
- **Insights** (`lib/ai/insights.ts`): the model receives only an aggregate snapshot (`insightSnapshot`) — no visitor ids, daily granularity. After generation, every statement's numbers are checked against the snapshot; ungrounded statements are removed (count stored as `removed`). Comparisons are dropped unless both periods have ≥ 20 views. Revenue is never discussed (`revenue_data_available: false`). Fewer than 15 views → no AI call, honest message.
- Prompt-injection surface (menu photos/transcripts) is limited by strict output schemas and post-validation; outputs are never executed or rendered as HTML.

## Cost controls
Images are downscaled before sending, fast model for small tasks, per-plan quotas, per-minute limits, 3-minute cap on recordings, 10 MB upload cap.

## Adding a provider
Implement `AiProvider.generateJson(req, signal)` in `src/server/ai/<name>.ts`, map its errors to `AiProviderError` kinds, and swap the provider in `service.ts` (or select by env). Features and prompts stay unchanged.
