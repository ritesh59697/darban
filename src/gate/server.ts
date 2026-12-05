// Darban Gate: an x402 seller where Self Agent ID decides who gets served.
// Order of checks on every paid route:
//   raw body → Self Agent ID proof (SelfAgentVerifier) → per-human daily allowance (by nullifier) → x402 paywall → handler
// An agent with no verified human behind it is turned away before it is ever shown a price.
import express, { type Request, type Response, type NextFunction } from "express";
import { SelfAgentVerifier } from "@selfxyz/agent-sdk";
import { paymentMiddleware, x402ResourceServer } from "@x402/express";
import { HTTPFacilitatorClient } from "@x402/core/server";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import { getAddress, isAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { env, num, facilitatorAsset, usdToUnits, attributionCodes } from "../config.js";
import { chain, publicClient } from "../chain.js";
import { fileURLToPath } from "node:url";
import { checkCounterparty } from "../check.js";
import { record, entries } from "../ledger.js";
import { renderDashboard } from "./dashboard.js";
import { renderGuide } from "../web/guide.js";

const { network, asset } = await facilitatorAsset();
const price = usdToUnits(env("PRICE_USD"), asset.decimals);
// PayTo is just an address; the Gate never needs the seller's key when SELLER_PAY_TO is set.
const payTo = env("SELLER_PAY_TO", { optional: true })
  ? getAddress(env("SELLER_PAY_TO"))
  : privateKeyToAccount(env("SELLER_PRIVATE_KEY") as `0x${string}`).address;
const perHumanDaily = num("PER_HUMAN_DAILY_CALLS");
const appCodes = attributionCodes();

// 1. Self Agent ID: only agents with a fresh, verified human proof on Celo mainnet get past here.
//    sybilLimit(0): a person may run several agents; we group them by nullifier below instead.
const verifier = SelfAgentVerifier.create()
  .network(env("SELF_NETWORK") as "mainnet" | "testnet")
  .sybilLimit(0)
  .rateLimit({ perMinute: 30 })
  .build();

// 2. One allowance per human per UTC day, shared by every agent that human runs.
const usage = new Map<string, number>(); // `${day}:${nullifier}` → paid calls
const today = () => new Date().toISOString().slice(0, 10);
function perHumanAllowance(req: Request, res: Response, next: NextFunction) {
  const agent = (req as Request & { agent?: { agentId: bigint; nullifier: bigint } }).agent!;
  const key = `${today()}:${agent.nullifier}`;
  const used = usage.get(key) ?? 0;
  if (used >= perHumanDaily) {
    record({ kind: "limited", agentId: agent.agentId.toString(), used, allowance: perHumanDaily });
    return res.status(429).json({ error: "This person's daily allowance is used up, across all of their agents.", used, allowance: perHumanDaily, resetsAt: `${today()}T24:00:00Z` });
  }
  next();
}

// 3. x402 through Celo's native facilitator, priced in the asset the facilitator lists live.
const facilitator = new HTTPFacilitatorClient({
  url: env("X402_FACILITATOR_URL"),
  createAuthHeaders: async () => {
    const h = { "X-API-Key": env("X402_API_KEY") };
    return { verify: h, settle: h, supported: h };
  },
});
const resourceServer = new x402ResourceServer(facilitator).register("eip155:*", new ExactEvmScheme());
resourceServer.onAfterSettle(async (ctx) => {
  const auth = (ctx.paymentPayload.payload as { authorization?: { from?: string; nonce?: string } }).authorization;
  record({ kind: "settled", tx: ctx.result.transaction, payer: auth?.from ?? ctx.result.payer, nonce: auth?.nonce, amount: price.toString(), asset: asset.symbol, decimals: asset.decimals });
});
const routes = {
  "GET /check/*": {
    accepts: [{
      scheme: "exact" as const,
      network: network as `${string}:${string}`,
      payTo,
      price: { amount: price.toString(), asset: getAddress(asset.asset), extra: { name: asset.name, version: asset.version } },
    }],
    description: "Counterparty check for an agent on Celo: verified human (Self Agent ID), ERC-8004 identity, Altana spend caps.",
    extensions: { "builder-code": { codes: appCodes } },
  },
};

const app = express();
app.use(express.json({ verify: (req, _res, buf) => { (req as Request & { rawBody?: Buffer }).rawBody = buf; } }));

// Turned-away agents are logged: they are part of what the service does.
app.use("/check", (req, res, next) => {
  const end = res.json.bind(res);
  res.json = (body: unknown) => {
    if (res.statusCode === 401 || res.statusCode === 403) {
      record({ kind: "turned_away", status: res.statusCode, reason: (body as { error?: string })?.error, claimed: req.header("x-self-agent-address") ?? null });
    }
    return end(body);
  };
  next();
});
app.use("/check", verifier.auth(), perHumanAllowance);
app.use(paymentMiddleware(routes, resourceServer));

app.get("/check/:address", async (req, res) => {
  const agent = (req as Request & { agent: { agentId: bigint; nullifier: bigint; address: string } }).agent;
  if (!isAddress(req.params.address)) return res.status(400).json({ error: "Not an address" });
  const key = `${today()}:${agent.nullifier}`;
  usage.set(key, (usage.get(key) ?? 0) + 1);
  const report = await checkCounterparty(req.params.address);
  const payment = req.header("payment-signature") ?? req.header("x-payment");
  let nonce: string | undefined;
  try { nonce = JSON.parse(Buffer.from(payment ?? "", "base64").toString()).payload?.authorization?.nonce; } catch { /* informational */ }
  record({ kind: "served", agentId: agent.agentId.toString(), agentAddress: agent.address, subject: report.address, verdict: report.verdict.summary, nonce, usedToday: usage.get(key), allowance: perHumanDaily });
  res.json({ servedTo: { selfAgentId: agent.agentId.toString(), usedToday: usage.get(key), allowance: perHumanDaily }, ...report });
});

app.use("/ui", express.static(fileURLToPath(new URL("../ui", import.meta.url))));
app.get("/favicon.ico", (_req, res) => res.redirect(301, "/ui/favicon.svg"));
app.get("/api/meta", async (_req, res) => res.json({ chainId: env("CHAIN_ID"), block: (await publicClient().getBlockNumber()).toString() }));
app.get("/api/ledger", (_req, res) => res.json(entries(200)));
// Outside-user flow: a public page where anyone runs one job from their own passkey wallet (src/web/try.ts).
// It reads config from here and talks to Celo, Altana and Self directly; this server never sees their keys.
const web = (f: string) => fileURLToPath(new URL(`../web/${f}`, import.meta.url));
app.use("/web", express.static(web("dist")));
app.get("/api/config", (_req, res) => {
  const c = chain();
  res.json({
    chainId: c.id, chainName: c.name, rpcUrl: env("RPC_URL"), explorer: c.blockExplorers!.default.url,
    selfApiUrl: env("SELF_API_URL"), appCodes,
    token: { address: getAddress(asset.asset), symbol: asset.symbol, decimals: asset.decimals },
    native: { symbol: c.nativeCurrency.symbol, decimals: c.nativeCurrency.decimals },
    capDefaultUsd: env("TRY_CAP_USD"), period: env("SESSION_PERIOD"), ttlHours: num("TRY_TTL_HOURS"), rpName: env("PASSKEY_NAME"),
  });
});
app.get("/try", (_req, res) => res.sendFile(web("try.html")));
app.use("/docs/img", express.static(fileURLToPath(new URL("../../docs/img", import.meta.url))));
app.get("/guide", (req, res) => res.type("html").send(renderGuide(env("GATE_PUBLIC_URL", { optional: true }) || `${req.protocol}://${req.get("host")}`)));
app.get("/", (_req, res) => res.type("html").send(renderDashboard({ payTo, asset: asset.symbol, priceUsd: env("PRICE_USD"), perHumanDaily, chainId: env("CHAIN_ID"), explorer: chain().blockExplorers!.default.url })));

app.listen(Number(process.env.PORT ?? num("GATE_PORT")), () => console.log(`Darban Gate on :${env("GATE_PORT")} · ${env("PRICE_USD")} USD in ${asset.symbol} per check · payTo ${payTo}`));
