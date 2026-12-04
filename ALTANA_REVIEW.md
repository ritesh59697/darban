# Altana SDK review (post in Altana Telegram → "SDK - Bug Report", then paste the link into the Loops House submission)

**SDK:** @altananetwork/sdk 1.2.0 · Celo mainnet (42220) · Node 24

**What I tried:** `createClient({ chains: [CELO] })` then `client.createWallet({ signer: signerFromPrivateKey(key) })` for a fresh key.

**What happened:** `createWallet` throws `InternalRpcError` from `https://relay.altana.network`:
`wallet_upgradeAccount` with `"chainId":"0x1"` → `price unavailable for asset AssetUid("eth")`.
The client was configured for Celo only. The Ethereum leg comes from `CELO.provisionAlso` (added in 1.0.0: "A wallet created for Celo is also set up on Ethereum"), so a Celo-only builder can't create a wallet at all.

**Reproduce:**
```ts
import { createClient, CELO, signerFromPrivateKey } from "@altananetwork/sdk";
import { generatePrivateKey } from "viem/accounts";
const c = createClient({ chains: [CELO] });
await c.createWallet({ signer: signerFromPrivateKey(generatePrivateKey()) }); // throws: price unavailable for asset eth
```

**Workaround that works:** `createClient({ chains: [{ ...CELO, provisionAlso: undefined }] })` → wallet created.

**Suggestions:**
- Make a failed `provisionAlso` leg non-fatal, reported like the multi-chain grant legs are. It is a convenience for passkey wallets, not something Celo execution needs.
- Or expose `provisionAlso: false` as a documented option on `createClient`.

**Tx hash from my Altana wallet:** _add the session grant tx after it lands_
