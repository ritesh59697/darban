// Points the agent's ERC-8004 record at the live Gate: reads the record onchain, replaces localhost-style
// endpoints with GATE_PUBLIC_URL, and writes it back from the agent wallet (owner-signed, tagged via execute).
// Usage: npm run agent:uri -- <agentId> [--dry]
import { getErc8004Agent, decodeErc8004AgentUri, encodeErc8004AgentUri, buildErc8004SetAgentUriCall, networkByChainId } from "@altananetwork/sdk";
import { getAddress } from "viem";
import { altana, ownerSigner } from "../src/agent/altana.js";
import { env, facilitatorAsset } from "../src/config.js";

const agentId = BigInt(process.argv[2] ?? (() => { throw new Error("usage: npm run agent:uri -- <agentId> [--dry]"); })());
const chainId = Number(env("CHAIN_ID"));
const network = networkByChainId(chainId)!;
const live = env("GATE_PUBLIC_URL").replace(/\/$/, "");
const { owner, agentUri } = await getErc8004Agent(network, agentId);
const file = decodeErc8004AgentUri(agentUri);
console.log("owner", owner, "\nbefore", JSON.stringify(file.services));
const next = { ...file, services: file.services.map((s) => (/localhost|127\.0\.0\.1/.test(s.endpoint) ? { ...s, endpoint: live } : s)) };
console.log("after ", JSON.stringify(next.services));
if (process.argv.includes("--dry")) process.exit(0);
const client = altana();
const wallet = await client.createWallet({ signer: ownerSigner() });
if (getAddress(owner) !== getAddress(wallet.address)) throw new Error(`agent ${agentId} is owned by ${owner}, not our wallet ${wallet.address}`);
const { asset } = await facilitatorAsset();
const res = await client.execute({ wallet, signer: ownerSigner(), calls: [buildErc8004SetAgentUriCall(chainId, agentId, encodeErc8004AgentUri(next))], feeToken: getAddress(asset.asset) } as never);
console.log(res.status, res.transactionHash);
