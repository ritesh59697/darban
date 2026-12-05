# Altana SDK review (Altana Builders Telegram → "SDK - Bug Report"; then paste the message link into the Loops House submission)

Posted Dec 5, logged as https://github.com/altananetwork/altana-sdk/issues/189 (link in the submission).

Earlier draft (Celo wallet creation failing on the Ethereum `provisionAlso` leg) dropped: already filed as altana-sdk #185 and #186.

SDK review: fetchWithX402 can't re-sign request auth on the paid retry
Project: Darban (Agents Open for Business, Altana + Self Agent ID tracks) · @altananetwork/sdk 1.2.0 · Celo mainnet
Wallet: 0x9F3E7884eCC3FE2a27AC75d7dcD2940af31DAB44 (ERC-8004 #10249)

**What I tried:** my agent buys a check from a seller that wants Self Agent ID auth on every request (a signature over method, URL, body and timestamp; replays are rejected). It pays over x402 from an Altana session:
`client.fetchWithX402({ session, url, init: { headers: signedHeaders }, preferRail: "eip3009" })`

**What happened:** fetchWithX402 sends `init`, gets the 402, then retries with `{ ...init, headers + X-PAYMENT }`. The same one-time signature goes out twice, so the seller rejects the paid retry as a replay (401). There is no option to rebuild headers per attempt or pass a custom fetch: `x402.js` calls the global `fetch` directly.

**Reproduce** (spends nothing: a throwaway key that was never granted, so the facilitator refuses settlement): [`scripts/repro-x402-retry-headers.ts`](../scripts/repro-x402-retry-headers.ts)
```
npx tsx scripts/repro-x402-retry-headers.ts
attempt 1: paid=false x-request-signature=sig-1796435890408
attempt 2: paid=true x-request-signature=sig-1796435890408
```

**Workaround we ship:** wrap `globalThis.fetch` for the call so every request to the seller's origin is signed fresh ([`src/agent/pay-gate.ts#L15`](src/agent/pay-gate.ts#L15)). It works (x402 payment 0x8bc53b77794293069031adf25aba9bc9f330a34a3e3e8d77b1ef055542a80828), but patching a global is unsafe when other requests run at the same time.

**What worked well:** the session key's ERC-1271 payment on the EIP-3009 USD₮ rail through Celo's facilitator settled first time, and revoke stopped the agent at once.

**Suggestions:**
- Accept `fetch?: typeof fetch` in the fetchWithX402 options, or
- Let `init` be a function `(attempt: "initial" | "paid") => RequestInit`, or add an `onBeforeRequest` hook.

**Tx hashes from my Altana wallet:**
- Session grant: 0xe3ce56d05720bcb9a38d24aab60816ce30a0108a4ba0feb7d0ad70a22e9cb211
- Tagged payout from the session: 0x827e1bf8b44b99b401a1b1728eae5d3419d69610003bbeae3fe0bf81dac65af7
