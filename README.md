# 3A AI

Arabic and English AI chat app on Cloudflare Workers: feasibility studies, scheduling, sites with a link, writing, images, CSV analysis. Runs on the Cloudflare free plan (Workers AI free allowance, D1).

## Install your own copy

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/mohamed-3a-ai/3a-ai)

1. Press the button and sign in to your Cloudflare account (free plan is enough).
2. When asked, set `BETTER_AUTH_SECRET` (any long random text, 40+ characters) and `OWNER_EMAIL` (your login, like `01xxxxxxxxx@phone.3a.ai`).
3. Press Deploy. The database is created and migrated automatically.
4. Open your new `*.workers.dev` link and sign up with the same phone number you used for `OWNER_EMAIL`. That account becomes the owner.
5. Optional: add `TAVILY_API_KEY` (free key from tavily.com) in Worker settings for web search with sources.

No billing is required. If Cloudflare asks for a paid plan, stop and re-check you are on Workers Free.

## Develop

```
npm install
cp .dev.vars.example .dev.vars
npm run dev
```
