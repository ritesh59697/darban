# Celo "Agents Open for Business" — Darban

- Event: https://www.loops.house/agents-open-for-business
- **Submissions close Mon Dec 7, 09:00 GMT (14:30 IST).** Winners Fri Dec 11.
- Repo: https://github.com/ritesh59697/darban (public)
- Tracks: **Altana Smart Agentic Wallets** ($750/$250 + XP) and **Self Agent ID: Verified Agent Payments** ($700/$300)

## Pitch
Darban is a doorkeeper for agent payments on Celo. Before an agent pays or serves another agent, it asks Darban:
is a real person behind it (Self Agent ID), what is it allowed to spend (Altana Keystore), who is it (ERC-8004).
Darban sells that check over x402 — only to Self-verified agents, with one daily allowance per human shared across
all their agents — and Darban's own agent works from an Altana wallet under a session key its owner caps and can revoke.

## Track requirements (from the track pages, Dec 4)
Altana:
- Agent acts from an Altana wallet on Celo mainnet
- ≥1 session key with spend cap / allowlist / expiry, shown in demo
- Demo shows a revoke tx and the agent being stopped
- ERC-8004 identity
- (optional XP) product review posted in Altana Telegram "SDK - Bug Report" with tx hash

Self Agent ID:
- Agent registered with Self Agent ID on mainnet; submit agentId (`GET https://agent-api.self.xyz/api/agent/info/42220/<agentId>`)
- ≥1 x402 payment through Celo's native facilitator (submit hash)
- Service checks human proof (SelfAgentVerifier / registry read) before serving; link file + line
- Demo: verified agent pays, unverified agent turned away; per-person limit shared by two agents of the same person
- ERC-8004 identity
- **Public X post from a team member: what you built + demo clip + repo link, tagging @selfxyz and @Celo**

General: Celo mainnet only; attribution tag in every counted tx; x402 sellers register PayTo; code from Nov 20; sponsored gas is not a builder contribution; independent user = wallet outside team, not funded by us (another team's ERC-8004 agent paying us counts).

## Decisions
- Name Darban (collision-checked: none among 72 entries on Dec 4, none site-wide).
- Altana wallet = EIP-7702 on the owner key; private-key admin (browser wallets can't be Altana admin; passkey skips auto ERC-8004).
- Altana auto-registers the wallet on ERC-8004 (`0x8004A169…a432`) after its first action, with our agentIdentity record.
- Self agents registered in `linked` mode, NFT owned by the Altana wallet address → one identity chain: Self agent → owner wallet → Altana session.
- x402: seller uses `@x402/express` with Celo facilitator `api.x402.celo.org`; asset metadata read live from `/supported`. Buyer pays from the Altana session (EIP-3009 USDC/USD₮ via ERC-1271). Self headers re-signed on the paid retry (Self verifier rejects replays).
- x402 cap is SDK-enforced (not onchain); onchain cap + allowlist are shown through `execute` reverts. README says so.

## Addresses
- Agent wallet (Altana / ERC-8004): `0x9F3E7884eCC3FE2a27AC75d7dcD2940af31DAB44`
- Gate PayTo: `0x0714e53EC8680C61A6c06f77aD7877320743DcB7`

## Notes
- Altana relay rejects the Ethereum `provisionAlso` leg for Celo wallets ("price unavailable for asset eth"); we provision on Celo only (`ALTANA_PROVISION_ALSO=false`). Drafted as Altana product review (docs/ALTANA_REVIEW.md, 5,000 XP if selected).
- Loops House tag (issued Dec 4 at enrollment): `celo_8601b1d6feb2`, in `.env` as `ATTRIBUTION_CODE`. Not repo-derived; joining a team changes it. Score is tied to ONE agent wallet for the whole event: `0x9F3E…AB44`, entered at submission or via the playground "Add wallet". ERC-8004 identity must come from that same wallet (Altana auto-registers it).
- `npm run tag:check` proves offline that our calls carry `altana,darban,celo_8601b1d6feb2` (Altana encodes, Celo lib decodes): passed Dec 4. 
- Dec 4 finding: grant and ERC-8004 registration txs carry NO tag (`npm run tag:verify` → none). Altana SDK 1.2.0 tags only `execute` (client.js passes `attribution` to execute/quoteExecute only). So count on execute txs (pay, offlist); admin txs won't count. Altana KeyStore one-time registration fee ≈ $0.50 in CELO (+10%), ~20.8 CELO at Dec 4 price.
- Gate hosting: render.yaml blueprint (needs only X402_API_KEY, ATTRIBUTION_CODE, SELLER_PAY_TO). Fallback: `cloudflared tunnel --url http://localhost:8787`.
- Not yet proven end to end: Altana session paying the Celo facilitator over EIP-3009 USD₮ via ERC-1271 — first mainnet run will tell; fallback is USDC (`X402_ASSET=USDC`).

## Status
- [x] Requirements read, name picked, repo created, keys generated (Dec 4)
- [x] User enrolled; tag in env and checked offline (Dec 4)
- [x] User: x402 key, faucets to `0x9F3E7884eCC3FE2a27AC75d7dcD2940af31DAB44`, Self scans
- [x] Gate + agent + console built (Dec 4); Gate 401s unsigned agents locally; check verified against a real mainnet Self agent (#231)
- [x] Funded Dec 4 (25 CELO, 1.1 USD₮). Session grant tx 0xe3ce56d0… and ERC-8004 agentId 10249 (tx 0xfa5d7fa6…)
- [x] First tagged execute tx: 0.01 USD₮ to PayTo, 0x5f3403b1fe046c7c88c0bd99fdf17ee80261932a6b5d58bc62af472fe0398408 — Celo `verifyTx` reads altana,darban,celo_8601b1d6feb2, sender = agent wallet (Dec 4)
- [x] Self agents registered Dec 4: A = agentId 259 (0xa43eb2F500f70019dA1952b44E912CB1ef46d130), B = 260 (0x7ab0A82a4BecbDDcc13409E83F2AA6Ab0876bbE7), both onchain_verified, linked to the agent wallet
- [x] x402 payment via Celo facilitator Dec 4: 0x8bc53b77794293069031adf25aba9bc9f330a34a3e3e8d77b1ef055542a80828 — 0.01 USD₮ from the Altana session (EIP-3009 via ERC-1271 works on USD₮) to PayTo; served to agent 259. Untagged, as expected for x402 settlements (PayTo registration covers it)
- [x] Full mainnet run Dec 4 (Gate local, PER_HUMAN_DAILY_CALLS=2 via env for the demo):
  - pay job: x402 check 0x5ca15b53… (served to agent 259, verdict verified human) → payout 0x827e1bf8… 0.01 USD₮ to agent A address, tag verified
  - agent B check 0xc288341f… on PayTo → owner rule refuses payout
  - agent A again → 429 shared allowance; unsigned → 401
  - offlist: refused before send by SDK/relay (no tx)
  - revoke 0x295e40cd… (untagged admin tx, fee 0.00497 USD₮); after it: execute fails "key unknown", x402 fails (ERC-1271 checker gone), Keystore sessions = []
  - Balances after: 6.24 CELO, 0.98 USD₮. To demo again: `npm run agent -- grant` — costs another KeyStore registration (~10.5 CELO, ≈$0.50) per new session key (see correction below)
- [x] PayTo 0x0714…DcB7 registered in the submission's x402 PayTo field (Dec 5)
- [x] Outside-user flow built Dec 4: /try (passkey Altana wallet in browser, browser-held session key, browser payee check, tagged payout, revoke from chain, send-back) + /guide (docs/USER-GUIDE.md). Tested without funds: page boots, payee check (verified/unverified), onchain key list, grant quote (needs ≈20.9 CELO one-time), tag read-back, no-session error, 375px no overflow. NOT tested: browser passkey creation, a funded grant/pay/revoke from a passkey wallet (needs a real user's funds; we must not fund it).
- [x] Hosted Dec 4 on Render (blueprint `darban`, service darban-gate, free plan, sleeps when idle): https://darban-gate.onrender.com — /, /try, /guide, /api/config all 200; unsigned /check → 401; /try boots and runs the payee check live. GATE_PUBLIC_URL set there.
- [x] ERC-8004 agent 10249 endpoint updated to https://darban-gate.onrender.com (tx 0xa2ef7c8800f6062ba0cbb13476dd8f3944a6e704fe41fa5af3cc3edbae239bf1, Dec 4; `npm run agent:uri -- 10249`)
- [x] Demo video rendered Dec 4: docs/video/darban-demo.mp4, 1080p, 2:44 (title card cut to 5.7s Dec 5), Kokoro am_michael, live mainnet run — grant 0xf469e5aafb4999cfdb6c94198a3a80db08a68829eecfb8d7c71a54eddd56933e, payout 0x407b92942158c6ec2af71b2ddbfd0d5ac66edbebe654726fa1ff3a0978869a58 (tag verified), revoke 0xeed12406bf0775a2ef74a3b50ba5e6b0d3097a25e706a7be900e173e24538c26. YouTube (unlisted, Dec 5): https://youtu.be/rabmsfxp2SQ
- [x] Submitted on Loops House Dec 5 (submission id 07732bb5…, editable until Dec 7 09:00 GMT): tracks Self Agent ID + Altana; agent wallet = payout wallet 0x9F3E…AB44; ERC-8004 10249, Self agentId 259, tag celo_8601b1d6feb2, PayTo 0x0714…DcB7; logo docs/img/logo.png; 4 screenshots from the demo. Page checks: tag seen on-chain (payout 0x407b…), ERC-8004 registered. Named user answered honestly (owner-run only so far). Public X post (Dec 5): https://x.com/Ritesh5969/status/2129030788822020306, added to the submission.
- [x] Altana product review posted Dec 5 in Altana Builders › SDK - Bug Report (fetchWithX402 re-sends one-time auth headers on the paid retry; repro scripts/repro-x402-retry-headers.ts), logged as https://github.com/altananetwork/altana-sdk/issues/189, link added to the submission's Altana track details.
- [ ] Outside user job (guide: /guide; consent line in section 8)
- [x] X post https://x.com/Ritesh5969/status/2129030788822020306 (tags @selfxyz @Celo, demo clip, repo), in the submission

- Correction Dec 4: the Altana KeyStore registration fee (≈ $0.50 in CELO, +10% margin) is charged **per key registered**, not once per wallet. The first grant registered the admin key and the session key (≈ 18.9 CELO); every later grant registers one new session key (≈ 10.5 CELO). Found when the video's live grant was refused with 6.24 CELO in the wallet (nothing spent).
