// The agent buys a counterparty check from a Darban Gate: Self Agent ID signs each request,
// the Altana session key signs the x402 payment (capped by the session's spend limit).
// x402 sends the same request twice (402, then paid). Self rejects a replayed signature,
// so every outgoing request to the Gate is signed afresh.
import { SelfAgent } from "@selfxyz/agent-sdk";
import type { Session } from "@altananetwork/sdk";
import { altana } from "./altana.js";
import { env } from "../config.js";

export function selfAgent(which: "A" | "B" = "A") {
  const key = env(which === "A" ? "SELF_AGENT_PRIVATE_KEY" : "SELF_AGENT_B_PRIVATE_KEY");
  return new SelfAgent({ privateKey: key, network: env("SELF_NETWORK") as "mainnet" | "testnet" });
}

async function withFreshSelfHeaders<T>(agent: SelfAgent | null, origin: string, run: () => Promise<T>): Promise<T> {
  if (!agent) return run();
  const base = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith(origin)) return base(input, init);
    const method = (init?.method ?? "GET").toUpperCase();
    const body = typeof init?.body === "string" ? init.body : undefined;
    const headers = new Headers(init?.headers);
    for (const [k, v] of Object.entries(await agent.signRequest(method, url, body))) headers.set(k, v);
    return base(input, { ...init, headers });
  }) as typeof fetch;
  try { return await run(); } finally { globalThis.fetch = base; }
}

export async function buyCheck(opts: { session: Session | null; agent: SelfAgent | null; subject: string; gate?: string }) {
  const gate = opts.gate ?? env("GATE_PUBLIC_URL");
  const url = `${gate.replace(/\/$/, "")}/check/${opts.subject}`;
  const origin = new URL(url).origin;
  const res = await withFreshSelfHeaders(opts.agent, origin, () =>
    opts.session
      ? altana().fetchWithX402({ session: opts.session, url, preferRail: "eip3009" })
      : fetch(url));
  const text = await res.text();
  let body: unknown = text;
  try { body = JSON.parse(text); } catch { /* not json */ }
  const receipt = res.headers.get("payment-response") ?? res.headers.get("x-payment-response");
  let settlement: unknown = null;
  if (receipt) try { settlement = JSON.parse(Buffer.from(receipt, "base64").toString()); } catch { /* ignore */ }
  return { status: res.status, body, settlement };
}
