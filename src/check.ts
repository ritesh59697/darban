// The product Darban sells: before an agent pays or serves another agent, it asks
//   1. Is a real, unique person behind it?        (Self Agent ID registry, via Self's public API)
//   2. Who is it?                                  (ERC-8004 identity registry)
//   3. What is it allowed to spend, and until when? (Altana account keys + spend caps, read onchain)
import { erc721Abi, getAddress, formatUnits, erc20Abi, type Address, type Hex } from "viem";
import { getKeys, erc8004Registry } from "@altananetwork/sdk";
import { env } from "./config.js";
import { publicClient } from "./chain.js";

const SPEND_INFOS_ABI = [{
  type: "function", name: "spendInfos", stateMutability: "view",
  inputs: [{ name: "keyHash", type: "bytes32" }],
  outputs: [{ name: "results", type: "tuple[]", components: [
    { name: "token", type: "address" }, { name: "period", type: "uint8" }, { name: "limit", type: "uint256" },
    { name: "spent", type: "uint256" }, { name: "lastUpdated", type: "uint256" },
    { name: "currentSpent", type: "uint256" }, { name: "current", type: "uint256" },
  ] }],
}] as const;
const PERIODS = ["minute", "hour", "day", "week", "month", "year"];

async function selfStatus(address: Address) {
  const res = await fetch(`${env("SELF_API_URL")}/api/agent/agents/${env("CHAIN_ID")}/${address}`);
  if (res.status === 400 || res.status === 404) return { humanBacked: false, agents: [] as unknown[] };
  if (!res.ok) throw new Error(`Self API answered ${res.status}`);
  const body = (await res.json()) as { agents: { agentId: number; isVerified: boolean; isOwner: boolean; isAgentKey: boolean; proofExpiresAt: string }[] };
  return { humanBacked: body.agents.some((a) => a.isVerified), agents: body.agents };
}

async function erc8004Status(address: Address) {
  const pc = publicClient();
  const registry = erc8004Registry(pc.chain!.id);
  const count = await pc.readContract({ address: registry, abi: erc721Abi, functionName: "balanceOf", args: [address] });
  return { registry, identities: Number(count) };
}

async function tokenLabel(token: Address) {
  if (/^0x0{40}$/i.test(token)) return { symbol: "CELO", decimals: 18 };
  const pc = publicClient();
  const [symbol, decimals] = await Promise.all([
    pc.readContract({ address: token, abi: erc20Abi, functionName: "symbol" }).catch(() => "?"),
    pc.readContract({ address: token, abi: erc20Abi, functionName: "decimals" }).catch(() => 18),
  ]);
  return { symbol, decimals: Number(decimals) };
}

async function altanaStatus(address: Address) {
  const pc = publicClient();
  const code = await pc.getCode({ address });
  if (!code || code === "0x") return { smartAccount: false, sessions: [] as unknown[] };
  let read: Awaited<ReturnType<typeof getKeys>>;
  try { read = await getKeys(pc, address); } catch { return { smartAccount: true, altana: false, sessions: [] }; }
  const now = Math.floor(Date.now() / 1000);
  const sessions = await Promise.all(read.keys.map(async (k, i) => {
    if (k.isSuperAdmin) return null;
    const keyHash = read.keyHashes[i] as Hex;
    const caps = await pc.readContract({ address, abi: SPEND_INFOS_ABI, functionName: "spendInfos", args: [keyHash] }).catch(() => []);
    return {
      keyHash,
      expiresAt: new Date(k.expiry * 1000).toISOString(),
      active: k.expiry === 0 || k.expiry > now,
      caps: await Promise.all(caps.map(async (c) => {
        const t = await tokenLabel(c.token);
        return { token: c.token, symbol: t.symbol, period: PERIODS[c.period], limit: formatUnits(c.limit, t.decimals), spentThisPeriod: formatUnits(c.currentSpent, t.decimals) };
      })),
    };
  }));
  return { smartAccount: true, altana: true, sessions: sessions.filter(Boolean) };
}

export async function checkCounterparty(raw: string) {
  const address = getAddress(raw);
  const [self, erc8004, altana] = await Promise.all([selfStatus(address), erc8004Status(address), altanaStatus(address)]);
  const capped = (altana.sessions as { active: boolean; caps: unknown[] }[]).some((s) => s.active && s.caps.length > 0);
  return {
    address,
    checkedAt: new Date().toISOString(),
    verdict: {
      humanBacked: self.humanBacked,
      hasAgentIdentity: erc8004.identities > 0,
      spendIsCapped: capped,
      summary: [
        self.humanBacked ? "a verified human stands behind it" : "no verified human behind it",
        erc8004.identities > 0 ? "registered on ERC-8004" : "not on ERC-8004",
        capped ? "acting under an onchain spend cap" : "no active onchain spend cap",
      ].join("; "),
    },
    self, erc8004, altana,
  };
}
