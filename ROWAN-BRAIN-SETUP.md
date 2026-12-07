# Rowan's AI brain (Cloudflare Worker)

This is the backend for the Little World website. It gives Rowan an actual language-model brain, saved state and diary, chat memory, and an hourly autonomous decision.

## Free-plan notes

Cloudflare Workers AI currently includes 10,000 Neurons per day on its Free plan. This is a small allowance, so Rowan's automatic thinking is deliberately limited to once per hour. If the daily allowance is reached, AI requests pause until the allowance resets. Check the current Cloudflare dashboard limits before enabling it.

## Create the Worker

1. Sign in to Cloudflare (if you are under 18, ask a parent or guardian to help with account setup).
2. Open **Workers & Pages** and create a Worker named `rowan-brain`.
3. Open its code editor and replace the starter code with the contents of `worker.js`, then deploy.
4. In the Worker settings, add a **Workers AI** binding named `AI`.
5. Add a **Workers KV** namespace named `ROWAN_MEMORY`, then bind it to this Worker with the variable name `MEMORY`.
6. In **Settings → Triggers → Cron Triggers**, add `0 * * * *` (once per hour).
7. Copy the Worker URL. It will look like `https://rowan-brain.<your-account>.workers.dev`.

## What the endpoints do

- `GET /state` — current mood, activity, goal, thought and diary.
- `POST /chat` with JSON `{"message":"Hello Rowan!"}` — chat with Rowan.
- `POST /think` — ask Rowan to make an autonomous decision immediately.
- Hourly Cron Trigger — Rowan chooses a safe activity and records a diary entry.

The Worker uses the Cloudflare-hosted `@cf/meta/llama-3.2-3b-instruct` model. The model runs on Cloudflare; no API key is placed in the public website.

## Important

- GitHub Pages hosts the website only. It cannot run the background AI process.
- The Worker and KV namespace are separate from the GitHub repository.
- The Free AI allowance is limited; it is not unlimited or guaranteed to stay free forever.
- The current website still needs its chat interface connected to the Worker URL. Do not paste any passwords, account tokens or secret keys into GitHub files or chat.
- Rowan is software making model-generated choices in a fictional world, not a conscious being.
