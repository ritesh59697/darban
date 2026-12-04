// Reads a mainnet tx and reports the ERC-8021 codes on it (Celo's verifyTx, Altana's parser as a second read).
import { verifyTx } from "@celo/attribution-tags";
import { parseAttribution } from "@altananetwork/sdk";
import { publicClient } from "../src/chain.js";
import { env } from "../src/config.js";

const hash = process.argv[2] as `0x${string}`;
if (!hash) throw new Error("usage: npm run tag:verify -- <txHash>");
const client = publicClient();
const celo = await verifyTx({ client: client as never, hash });
const tx = await client.getTransaction({ hash });
const altana = parseAttribution(tx.input);
console.log("verifyTx:", JSON.stringify(celo, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));
console.log("Altana parse:", altana?.codes.join(",") ?? "none");
const issued = env("ATTRIBUTION_CODE");
const ok = JSON.stringify(celo ?? {}).includes(issued) || !!altana?.codes.includes(issued);
console.log(ok ? `OK: ${issued} on ${hash}` : `MISSING: ${issued} not found on ${hash}`);
process.exit(ok ? 0 : 1);
