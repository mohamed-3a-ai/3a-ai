# 3A AI: standalone Cloudflare Workers port

Runs on Cloudflare Workers + D1 with the Google Gemini API. No MonstarX dependency at runtime.

## 1. Local run
```bash
npm install
cp .dev.vars.example .dev.vars        # then fill in BETTER_AUTH_SECRET and GEMINI_API_KEY
npm run db:migrate:local              # wrangler d1 migrations apply DB --local
npm run dev                           # http://localhost:3000
```
Checks done: `npx tsc --noEmit` clean, `npm run build` ok, all migrations apply to a fresh local D1, signup + session work, the voice routes return clean errors with no key.

## 2. Secrets, variables, bindings
| Name | Kind | Required | Purpose |
|---|---|---|---|
| `DB` | D1 binding | yes | database (already in wrangler.jsonc) |
| `BETTER_AUTH_SECRET` | secret | yes | signs sessions. Use `openssl rand -base64 32` |
| `GEMINI_API_KEY` | secret | yes | Google AI Studio key |
| `OWNER_EMAIL` | secret or var | recommended | email that gets owner role and lead notifications |
| `BETTER_AUTH_URL` | var | recommended | public https origin, e.g. `https://3a-ai.<subdomain>.workers.dev` or the custom domain |
| `FILES` | R2 binding | optional | uploads and generated images go to R2; otherwise D1 is used |
| `RESEND_API_KEY` + `EMAIL_FROM` | secret + var | optional | real email (reset links, lead notifications). Without them email is a logged no-op |
| `GEMINI_TEXT_MODEL`, `GEMINI_FALLBACK_MODEL`, `GEMINI_IMAGE_MODEL`, `GEMINI_TTS_MODEL`, `GEMINI_TRANSCRIBE_MODEL`, `GEMINI_TTS_VOICE` | vars | optional | override model choices |

## 3. Create and deploy (owner runs these)
```bash
npx wrangler login
npx wrangler d1 create 3a-ai-db
#   copy the printed database_id into wrangler.jsonc ("database_id")
npx wrangler d1 migrations apply DB --remote

# optional R2 (then uncomment r2_buckets in wrangler.jsonc)
npx wrangler r2 bucket create 3a-ai-files

# secrets (each prompts for the value)
npx wrangler secret put BETTER_AUTH_SECRET
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put OWNER_EMAIL
# optional: npx wrangler secret put RESEND_API_KEY

# BETTER_AUTH_URL / EMAIL_FROM: add under "vars" in wrangler.jsonc
npm run deploy                         # vite build + wrangler deploy
```
First deploy creates the Worker, so secrets can also be set after `npm run deploy`. Then register the owner account first (see risk below).

## 4. What changed
- `src/lib/ai.ts`: rewritten on Gemini REST `generateContent`. Same exports: `ai.generateText`, `generateJson`, `streamText`, `search`, `generateImage`, `generateSpeech`, `transcribe`. Falls back to a second model on 429/5xx.
- `src/lib/storage.ts`: R2 (`FILES`) if bound, else D1 tables `stored_files`/`stored_file_parts` (new migration `0007_stored_files.sql`, chunked base64, 6 MB cap). `/api/files/<key>` serves `public/` keys to anyone, other keys to signed-in users, with `nosniff` and a locked-down CSP.
- `src/lib/email.ts`: Resend if configured, else logs and returns success. Addresses `@phone.3a.ai` are never emailed.
- `src/lib/auth.ts`, `session.ts`, `auth-client.ts`: Google, MonstarX sign-in, popup plugin and preview cookie code removed. `auth-popup.ts` deleted. `getSignInOptions()` kept, returns `{google:false}`.
- `src/lib/db.ts`: D1 only (MonstarX data proxy removed). New `src/lib/env.ts` reads bindings/secrets.
- Deleted unused MonstarX helpers that only worked inside MonstarX: `monstarx/{cloudflare,firebase,stripe.server,checkout,country-data}.ts`, `MONSTARX.md`. Kept harmless local helpers (`seo`, `validation`, maps, countries...).
- `wrangler.jsonc`: new name `3a-ai`, D1 `3a-ai-db` with placeholder id (the exported id belonged to MonstarX).
- `migrations/0002`: added a missing trailing `;`. Without it `wrangler d1 migrations apply` fails on a fresh database.
- `api/voice/speech.ts`: now reads `language` as well as `lang` (the client sends `language`, the old route read `lang`, so Arabic was never selected).
- `package.json`: added `zod` (imported by ai.ts but undeclared), migration scripts target binding `DB`.
- UI, copy, schema tables, trial gating, owner panel, roles: untouched.

## 5. Will not behave the same as on MonstarX
- **Web search** (live prices, news, weather in chat) uses Gemini "Grounding with Google Search", which is not on the free tier. On free it errors and the chat silently answers without live data (the code already treats search as optional). Needs billing enabled.
- **Image generation** ("ارسم / generate an image"): all Gemini image models are paid-only. On free the request fails and the chat falls through to a normal text answer.
- **Speech (TTS)**: Gemini voices, WAV output, one voice (Kore) for both languages. Different sound than before. Arabic quality is not verified.
- **Transcription**: done by prompting a multimodal Gemini model, not a dedicated STT model. Browsers record WebM/Opus (Chrome) or MP4 (Safari). Gemini documents WAV, MP3, AIFF, AAC, OGG, FLAC, so WebM/MP4 may be rejected or flaky. Untested against the real API (no key was available). If it fails, the fix is converting audio to WAV in the browser.
- **Password reset email** does nothing until Resend is set up. Phone-number accounts have no real email, so they cannot reset by email at all (same as before).
- **Contact form** reports `emailSent: true` even in no-op mode; the lead is still saved in D1 and shows in the owner panel.
- Images saved in D1 mode live in the database (6 MB cap each, counts against D1 size). Use R2 for anything real.
- No per-app daily AI limit anymore; limits are Google's, per project.
- Generated image URLs are now `/api/files/public/ai/...` on the app's own domain.
- Everything against the real Gemini API is **untested** (no key, no account). It was tested against a mock that checks request shapes: text, stream, TTS, transcription, search, image, storage round trip incl. 1.5 MB file.

## 6. Risks found in the existing code (not changed)
- **Owner takeover**: `src/server/membership.ts` and `owner.ts` give the owner role to whoever registers `01xxxxxxxxx@phone.3a.ai` (the owner's phone) with no verification. Register that account first right after deploy, before sharing the URL. Better fix: restrict to `OWNER_EMAIL` only.
- Phone numbers are not verified (no SMS); trial abuse limits rely on a weak IP hash.

## 7. Gemini free tier and model choice
- Default text/transcription model: `gemini-3.5-flash-lite` (free of charge on the free tier, stable, the cheapest and highest-quota Flash class model, which matters because every chat turn is a request). Fallback: `gemini-3.1-flash-lite`.
- Better quality (long HTML sites, Arabic nuance): set `GEMINI_TEXT_MODEL=gemini-3.8-flash`, also free-tier eligible, but expect lower free quota.
- TTS: `gemini-3.8-flash-tts` (free tier). Image: `gemini-3.1-flash-image` (paid only).
- Free-tier rate limits are per Google project (not per key), reset at midnight Pacific, and exact RPM/RPD numbers are shown only in AI Studio, so check there. Free-tier content "is used to improve Google's products": users' chat text and voice go to Google for training. For a business with customer data, enable billing (Tier 1) to turn that off.
- App impact: all users share one quota. The app allows 60 trial messages per user and 500 per month, which one project's free quota will not cover with more than a few active users; expect 429 errors ("Service is busy" reply) under load. Plan to enable billing before real traffic.

## 8. Update: backend switched to Cloudflare Workers AI
`src/lib/ai.ts` now uses the `AI` binding (wrangler.jsonc `"ai": {"binding":"AI"}`), no Gemini or API key. Text and streaming: `@cf/google/gemma-4-26b-a4b-it` (thinking disabled), fallback `@cf/zai-org/glm-4.7-flash`. JSON: same models. Images: `@cf/black-forest-labs/flux-1-schnell`. Transcription: `@cf/openai/whisper-large-v3-turbo`. TTS and web search throw (not available). Free allocation: 10,000 neurons/day for the whole account, then requests fail until 00:00 UTC. Override models with vars AI_TEXT_MODEL, AI_FALLBACK_MODEL, AI_IMAGE_MODEL, AI_TRANSCRIBE_MODEL. Owner role: only OWNER_EMAIL.
