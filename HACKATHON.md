# Celo "Agents Open for Business" — Darban

- Event: https://www.loops.house/agents-open-for-business
- **Submissions close Mon Dec 7, 09:00 GMT (14:30 IST).** Winners Fri Dec 11.
- Repo: https://github.com/ritesh59697/darban (public; do NOT rename — the tag is derived from the slug)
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

## Status
- [x] Requirements read, name picked, repo created, keys generated (Dec 4)
- [ ] User: enroll, tag, x402 key, faucets, Self scans
- [ ] Gate + agent + console built
- [ ] Mainnet: first tagged tx verified, session grant, x402 payment, revoke
- [ ] Outside user job
- [ ] README, demo script, X post, submit
