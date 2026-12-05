// Repro for an Altana SDK review: fetchWithX402 sends the caller's `init` headers unchanged on the paid retry,
// and always calls the global fetch, so a per-request signed header (Self Agent ID, any nonce/timestamp auth)
// arrives twice with the same signature and the seller rejects the paid retry as a replay.
// Spends nothing: the session key is a throwaway that was never granted, so the facilitator refuses the payment.
// Run: npx tsx scripts/repro-x402-retry-headers.ts
import "dotenv/config";
import express from "express";
import { paymentMiddleware, x402ResourceServer } from "@x402/express";
import { HTTPFacilitatorClient } from "@x402/core/server";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import { createClient, CELO, signerFromPrivateKey } from "@altananetwork/sdk";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { getAddress } from "viem";
import { env, facilitatorAsset, usdToUnits } from "../src/config.js";

const { network, asset } = await facilitatorAsset();
const payTo = env("SELLER_PAY_TO", { optional: true })
  ? getAddress(env("SELLER_PAY_TO"))
  : privateKeyToAccount(env("SELLER_PRIVATE_KEY") as `0x${string}`).address;
const server = new x402ResourceServer(new HTTPFacilitatorClient({ url: env("X402_FACILITATOR_URL") }))
  .register("eip155:*", new ExactEvmScheme());
const seen: { attempt: number; auth: string | null; paid: boolean }[] = [];

const app = express();
app.use((req, _res, next) => {
  seen.push({ attempt: seen.length + 1, auth: req.header("x-request-signature") ?? null, paid: !!(req.header("x-payment") || req.header("payment-signature")) });
  next();
});
app.use(paymentMiddleware({
  "GET /paid": { accepts: [{ scheme: "exact", network, payTo,
    price: { amount: usdToUnits(env("PRICE_USD"), asset.decimals).toString(), asset: getAddress(asset.asset), extra: { name: asset.name, version: asset.version } } }] },
}, server));
app.get("/paid", (_req, res) => res.json({ ok: true }));
const listener = app.listen(0);
await new Promise((r) => listener.once("listening", r));
const port = (listener.address() as { port: number }).port;

// A session object for a key that was never granted: signing is local, settlement is refused.
const key = generatePrivateKey();
const session = {
  walletAddress: privateKeyToAccount(env("OWNER_PRIVATE_KEY") as `0x${string}`).address,
  signer: signerFromPrivateKey(key),
  publicKey: privateKeyToAccount(key).publicKey,
  permissions: {},
  expiry: Math.floor(Date.now() / 1000) + 3600,
} as never;

// Stand-in for a single-use request signature (Self Agent ID signs method + url + body + timestamp per request).
const oneTimeSignature = `sig-${Date.now()}`;
const client = createClient({ chains: [{ ...CELO, provisionAlso: undefined }] });
const res = await client.fetchWithX402({
  session, url: `http://127.0.0.1:${port}/paid`, preferRail: "eip3009", checkApprovals: false, checkSpendCap: false,
  init: { headers: { "x-request-signature": oneTimeSignature } },
}).catch((e: Error) => ({ status: `threw: ${e.message.slice(0, 120)}` }));

console.log("final status:", (res as { status: unknown }).status);
for (const s of seen) console.log(`attempt ${s.attempt}: paid=${s.paid} x-request-signature=${s.auth}`);
console.log(seen.length === 2 && seen[0].auth === seen[1].auth
  ? "RESULT: the paid retry re-sent the same one-time signature (no way to re-sign it per attempt)"
  : "RESULT: headers differ between attempts");
listener.close();
