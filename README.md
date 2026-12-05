# Darban

**A doorkeeper for agent payments on Celo.** Before an agent pays or serves another agent, it asks Darban three questions:

1. **Is a real, unique person behind it?** (Self Agent ID)
2. **Who is it?** (ERC-8004 identity registry)
3. **What is it allowed to spend, and until when?** (Altana Keystore: session keys, spend caps, expiry, read onchain)

Darban sells that check per request over **x402 on Celo**, and only to agents with a verified human behind them. Each person gets one daily allowance, shared by every agent they run. Darban's own agent works from an **Altana smart agentic wallet** under a session key its owner granted. The key carries a spend cap, a contract allowlist and an expiry, all enforced onchain, and the owner can revoke it in one transaction. Its job is to check a payee at the door and only then pay it, inside the cap.

> Built for Celo **Agents Open for Business** (Dec 2026). Tracks: **Altana Smart Agentic Wallets** and **Self Agent ID: Verified Agent Payments**. Celo mainnet only.

## Who it is for (named user, real job)

_TBD — filled in with the outside user and the job done for them, with their transaction links._

## Try it yourself (outside users)

**Live:** https://darban-gate.onrender.com · try it: https://darban-gate.onrender.com/try · guide: https://darban-gate.onrender.com/guide

`/try` on the Gate lets anyone run one real job from **their own** wallet, with their own funds. The guide is at `/guide` ([source](docs/USER-GUIDE.md)).

- **Wallet:** an Altana passkey wallet created in the browser. The admin key never leaves the user's device.
- **Agent key:** generated in the tab. The user grants it a cap, a USD₮-only allowlist and an expiry.
- **The job:** the agent checks the payee (Self Agent ID and ERC-8004, read from public sources in the browser) and pays only if the payee passes.
- **Revoke:** the user revokes from any browser, because the page reads the account's keys from the chain.
- **Tags:** the payout and the send-back are `execute` calls, so they carry `altana,darban,celo_…` with the user's wallet as `sender`.
- **Untagged by the SDK:** grant and revoke are admin calls, which the SDK does not tag.
- **Signers versus gas:** the user signs everything (passkey for admin actions, the session key for the agent), while Altana's relay submits the transactions and charges its fee in USD₮.
- **Code:** [`src/web/try.ts`](src/web/try.ts) and [`src/web/try.html`](src/web/try.html).

## What is live on Celo mainnet

| What | Link |
| --- | --- |
| Darban Gate (Render) | https://darban-gate.onrender.com |
| Agent wallet (Altana, EIP-7702) | [`0x9F3E…AB44`](https://celoscan.io/address/0x9F3E7884eCC3FE2a27AC75d7dcD2940af31DAB44) · [Keystore explorer](https://explorer.altana.network) |
| ERC-8004 identity | agentId **10249** · [registration tx](https://celoscan.io/tx/0xfa5d7fa65a3758dc74b045844ad95eee5970d2cad9b1780945eb7f4c0967651a) · endpoint set to the live Gate in [0xa2ef7c88…](https://celoscan.io/tx/0xa2ef7c8800f6062ba0cbb13476dd8f3944a6e704fe41fa5af3cc3edbae239bf1) |
| Self Agent ID | agent A **259** (`0xa43e…d130`), agent B **260** (`0x7ab0…bbE7`), same person — `GET https://agent-api.self.xyz/api/agent/info/42220/<agentId>` |
| Session grant (cap + allowlist + expiry) | [tx](https://celoscan.io/tx/0xe3ce56d05720bcb9a38d24aab60816ce30a0108a4ba0feb7d0ad70a22e9cb211) |
| First tagged agent tx (verified with `verifyTx`) | [0x5f3403b1…](https://celoscan.io/tx/0x5f3403b1fe046c7c88c0bd99fdf17ee80261932a6b5d58bc62af472fe0398408) |
| x402 payment via Celo facilitator | [0x8bc53b77…](https://celoscan.io/tx/0x8bc53b77794293069031adf25aba9bc9f330a34a3e3e8d77b1ef055542a80828): 0.01 USD₮, agent wallet → Gate PayTo, served to Self agent 259 |
| Payee paid after the check | x402 check [0x5ca15b53…](https://celoscan.io/tx/0x5ca15b53dfac0c2b2f9b4f5ff3a044c2b6bdfe6fc710ad89badf5691367a160d) (verdict: verified human) → payout [0x827e1bf8…](https://celoscan.io/tx/0x827e1bf8b44b99b401a1b1728eae5d3419d69610003bbeae3fe0bf81dac65af7), 0.01 USD₮ from the session, tagged `celo_8601b1d6feb2` |
| Unverified payee refused | agent B bought the check [0xc288341f…](https://celoscan.io/tx/0xc288341fd37c5daf7dbdc855b0edd0df9bc28eca8236941eeaa26c7542031163); verdict "no verified human, not on ERC-8004" fails the owner's rule, so nothing was paid |
| Two agents, one person, one limit | with `PER_HUMAN_DAILY_CALLS=2`: agent A (259) one paid check, agent B (260) one paid check, then agent A → `429` "allowance used up, across all of their agents"; an unsigned bot → `401` |
| Off-allowlist call refused | `approve` on another token: refused before sending ("This session key is not allowed to make this call") |
| Revoke, then the agent is stopped | [0x295e40cd…](https://celoscan.io/tx/0x295e40cd0c8089b909febfd4ccf5fe44df9f890c9f890df03fb08b47ce955934); then a transfer fails ("Key hash … is unknown") and an x402 payment fails (the account no longer accepts the key's ERC-1271 signature); Keystore lists no active sessions |
| Demo video ([YouTube, 2:48](https://youtu.be/bylP7koQMJQ)), recorded live Dec 4 | grant [0xf469e5aa…](https://celoscan.io/tx/0xf469e5aafb4999cfdb6c94198a3a80db08a68829eecfb8d7c71a54eddd56933e) → tagged payout [0x407b9294…](https://celoscan.io/tx/0x407b92942158c6ec2af71b2ddbfd0d5ac66edbebe654726fa1ff3a0978869a58) (`verifyTx` OK) → revoke [0xeed12406…](https://celoscan.io/tx/0xeed12406bf0775a2ef74a3b50ba5e6b0d3097a25e706a7be900e173e24538c26) |
| Gate PayTo | [`0x0714…DcB7`](https://celoscan.io/address/0x0714e53EC8680C61A6c06f77aD7877320743DcB7) |

Every call the agent sends through `execute` carries the ERC-8021 attribution tag (`altana,darban,celo_…`). The tag is set once on the Altana client ([`src/agent/altana.ts`](src/agent/altana.ts)). The issued code comes from `.env` and is format-checked at startup ([`src/config.ts`](src/config.ts)); `npm run tag:verify -- <hash>` reads it back from any mainnet tx. The owner's admin transactions (session grant, KeyStore and ERC-8004 registration, revoke) are built by the Altana SDK without a tag. x402 settlements cannot carry tags yet, so the Gate's PayTo address is registered with Loops House instead.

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
- [`src/gate/server.ts#L31`](src/gate/server.ts#L31) builds the `SelfAgentVerifier`.
- [`#L91`](src/gate/server.ts#L91) puts it in front of every paid route, ahead of the x402 paywall ([`#L92`](src/gate/server.ts#L92)). An agent with no verified human behind it gets `401` and is never shown a price.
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
