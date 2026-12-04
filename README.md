# Darban

**A doorkeeper for agent payments on Celo.** Before an agent pays or serves another agent, it asks Darban three questions:

1. **Is a real, unique person behind it?** (Self Agent ID)
2. **Who is it?** (ERC-8004 identity registry)
3. **What is it allowed to spend, and until when?** (Altana Keystore: session keys, spend caps, expiry, read onchain)

Darban sells that check per request over **x402 on Celo**, and only to agents with a verified human behind them. Each person gets one daily allowance, shared by every agent they run. Darban's own agent works from an **Altana smart agentic wallet** under a session key its owner granted. The key carries a spend cap, a contract allowlist and an expiry, all enforced onchain, and the owner can revoke it in one transaction. Its job is to check a payee at the door and only then pay it, inside the cap.

> Built for Celo **Agents Open for Business** (Dec 2026). Tracks: **Altana Smart Agentic Wallets** and **Self Agent ID: Verified Agent Payments**. Celo mainnet only.

## Who it is for (named user, real job)

_TBD — filled in with the outside user and the job done for them, with their transaction links._

## What is live on Celo mainnet

| What | Link |
| --- | --- |
| Agent wallet (Altana, EIP-7702) | [`0x9F3E…AB44`](https://celoscan.io/address/0x9F3E7884eCC3FE2a27AC75d7dcD2940af31DAB44) · [Keystore explorer](https://explorer.altana.network) |
| ERC-8004 identity | _agentId TBD_ ([8004scan](https://8004scan.io)) |
| Self Agent ID | agent A _TBD_, agent B _TBD_ (same person) — `GET https://agent-api.self.xyz/api/agent/info/42220/<agentId>` |
| Session grant (cap + allowlist + expiry) | _tx TBD_ |
| x402 payment via Celo facilitator | _tx TBD_ |
| Payee paid after the check | _tx TBD_ |
| Off-allowlist call refused | _TBD_ |
| Revoke, then the agent is stopped | _tx TBD_ |
| Gate PayTo | [`0x0714…DcB7`](https://celoscan.io/address/0x0714e53EC8680C61A6c06f77aD7877320743DcB7) |

Every transaction the agent sends carries the ERC-8021 attribution tag (`altana,darban,celo_…`). The tag is set once on the Altana client ([`src/agent/altana.ts`](src/agent/altana.ts)). At startup the app checks that the issued code matches this repository and refuses to run if it doesn't ([`src/config.ts`](src/config.ts)). x402 settlements cannot carry tags yet, so the Gate's PayTo address is registered with Loops House instead.

## How it works

```
 owner ──grant (cap, allowlist, expiry)──▶ Altana wallet ──session key──▶ Darban agent
                                                                        │
                       GET /check/<payee>  (Self Agent ID signature)    ▼
 Darban Gate ◀──────────────────────────────────────────────────────────┤
   1. Self Agent ID proof?          no  → 401, never shown a price      │
   2. this person's daily allowance? used up → 429 (shared by all their agents)
   3. x402: 402 → agent pays from its session (Celo facilitator) → 200 report
                                                                        ▼
                         verdict passes the owner's rule → transfer from the Altana session (capped onchain)
 owner ──revoke (one tx)──▶ the agent's next action fails
```

**Self Agent ID decides who is served.**
- [`src/gate/server.ts#L29`](src/gate/server.ts#L29) builds the `SelfAgentVerifier`.
- [`#L89`](src/gate/server.ts#L89) puts it in front of every paid route, ahead of the x402 paywall ([`#L90`](src/gate/server.ts#L90)). An agent with no verified human behind it gets `401` and is never shown a price.
- The per-person allowance ([`#L38`](src/gate/server.ts#L38)) is counted by Self's human nullifier, so two agents of the same person share one limit.

**Altana enforces what the agent can do.** The session is granted at [`src/agent/actions.ts#L54-L59`](src/agent/actions.ts#L54-L59):
- `calls` is the allowlist: only the stablecoin contract.
- `spend` is the onchain cap per period, and relay fees are drawn from it too.
- `expiry` is the time limit.
- `x402Tokens` approves the session to sign EIP-3009 x402 payments.

Revoking is one call ([`#L99`](src/agent/actions.ts#L99)).

**Honest limits:**
- The cap on *x402* payments is applied by the Altana SDK before it signs. An x402 authorization never passes through the account, so the chain can't see it. Calls through `execute` (the payout, the off-allowlist attempt) are capped and filtered by the account onchain.
- The Gate keeps its per-person counters in memory, per process.

## Run it

```bash
npm ci
npm run keygen                       # owner + PayTo keys into .env, prints addresses only
scripts/self-register.sh A           # Self Agent ID, mainnet, passport scan in the Self app
scripts/self-register.sh B           # a second agent of the same person
npm run gate                         # the x402 seller (Self-gated)
npm run console                      # owner console on 127.0.0.1: session, cap, allowlist, revoke
npm run agent -- grant               # owner grants the session
npm run agent -- check <address>     # agent buys a check (paid over x402)
npm run agent -- pay <address> 0.01  # the job: check the payee, then pay inside the cap
npm run agent -- offlist             # a call off the allowlist: refused
npm run agent -- revoke              # one transaction; the agent is stopped
```

All addresses, endpoints, prices and limits come from `.env` (see [`.env.example`](.env.example)) or live endpoints. The token, its decimals and its EIP-712 domain are read from the facilitator's `/supported`. Nothing is hardcoded.

## Stack

- `@altananetwork/sdk`: smart agentic wallet, session keys, `fetchWithX402`, revoke
- `@selfxyz/agent-sdk`: `SelfAgent` (signs requests), `SelfAgentVerifier` (gates the service)
- `@x402/express` + Celo facilitator `api.x402.celo.org`
- `@celo/attribution-tags`: ERC-8021 tag verification
- ERC-8004 identity registry on Celo (`erc8004Registry(42220)` from the Altana SDK)

All code was written during the hackathon (from Dec 4, 2026).
