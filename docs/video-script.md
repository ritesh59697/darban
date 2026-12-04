# Darban demo video script (about 2:50)

This video is for the Altana Smart Agentic Wallets and Self Agent ID judges. Every action in it is real and runs on Celo mainnet.

- **Narration:** Kokoro-82M runs locally with the voice `am_michael`. The settings are in `docs/video/voice.json`.
- **Scenes:** the spoken lines and the captions live in `docs/video/scenes.json`.
- **Recording:** `docs/video/record.mjs` drives a real browser.
- **Render:** `docs/video/render.sh` produces `docs/video/darban-demo.mp4` at 1080p. The output is gitignored.

## Setup the recording uses

- The landing page, `/try` and `/guide` come from the live Gate at https://darban-gate.onrender.com.
- **Owner console:** it runs on 127.0.0.1 with the owner's key from `.env`.
- **Agent-side Gate:** the agent's paid checks go to a Gate on this laptop with `PER_HUMAN_DAILY_CALLS=2`. That makes the shared-limit `429` show up after two paid checks instead of twenty. Everything else in it matches the hosted Gate: same code, same facilitator, same PayTo. The caption says so.
- **Live transactions, about 0.08 USD₮ in total plus the key fee below:**
  - the grant;
  - one x402 check and one payout (agent A);
  - one x402 check (agent B);
  - the revoke.
- **CELO:** each grant registers a new session key in the Altana KeyStore, about 10.5 CELO (≈ $0.50 plus margin) per render.
- **Fast-forward:** waits for Celo confirmation are sped up and labelled.

## Scenes

| # | Screen | Voiceover |
|---|---|---|
| 1 | Title card | Darban. A doorkeeper for agent payments on Celo. Before an agent pays anyone, it asks who is really on the other side. |
| 2 | Live landing page, hero, then "three questions" | Agents are starting to pay each other… Darban answers those three questions at the door. This is the live site, on Celo mainnet. |
| 3 | Owner console: **Grant session**. The session card shows the cap, allowlist, expiry and grant tx | The owner grants the agent a session key… only the owner can take the key back. |
| 4 | Console: **Check only** with "no Self proof" → `401` | An agent with no human proof… four oh one, and never even sees a price. |
| 5 | Console: **Check & pay** a verified payee as agent A → x402 settlement plus payout tx | Agent A carries a Self Agent ID… pays it, from its capped session. |
| 6 | Console: **Check & pay** the Gate's PayTo as agent B → not paid | Agent B, run by the same person… nothing is paid. |
| 7 | Console: **Check only** as agent A → `429` | Each person gets one daily allowance… a four twenty nine. |
| 8 | Console: **Try a call off the allowlist** → refused | The session key refuses it, before anything is sent. |
| 9 | Console: **Revoke**, then **Check & pay** again → stopped | The owner revokes the key in one transaction. The agent is stopped. |
| 10 | Terminal: `npm run tag:verify` on this run's payout; `npm run agent:uri -- 10249 --dry` | Every agent transaction carries the attribution tag… points at the live Gate. |
| 11 | Live `/try`, then `/guide` | Anyone can try it with their own wallet… |
| 12 | End card: repo, live URL, ids | Darban. Self Agent ID decides who is served. Altana decides what the agent can spend. Built on Celo. |

The full lines are in `docs/video/scenes.json`.

## Render

```bash
cd docs/video && npm install && npx playwright install chromium && ./render.sh
```

The Kokoro voice runs in a Python venv. `KOKORO_PYTHON` can point at an existing one, for example Sluice's `docs/video/.venv/bin/python`.
