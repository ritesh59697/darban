// Creates the local keys Darban needs and writes them to .env (never printed).
// Prints only public addresses, so they can be registered on Loops House.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const ENV = ".env";
if (!existsSync(ENV)) writeFileSync(ENV, readFileSync(".env.example", "utf8"));
const env = readFileSync(ENV, "utf8");

const has = (name: string) => new RegExp(`^${name}=0x[0-9a-fA-F]{64}\\s*$`, "m").test(env);

const keys: Record<string, string> = {
  OWNER_PRIVATE_KEY: "Altana wallet admin (the owner; the agent never sees it). Wallet address = agent wallet.",
  SELLER_PRIVATE_KEY: "Darban Gate PayTo wallet (receives x402 payments).",
};

let out = env;
for (const name of Object.keys(keys)) {
  if (has(name)) continue;
  const line = `${name}=${generatePrivateKey()}`;
  out = new RegExp(`^${name}=.*$`, "m").test(out) ? out.replace(new RegExp(`^${name}=.*$`, "m"), line) : `${out.trimEnd()}\n${line}\n`;
}
if (out !== env) writeFileSync(ENV, out);

const final = readFileSync(ENV, "utf8");
const addr = (n: string) => privateKeyToAccount(final.match(new RegExp(`^${n}=(0x[0-9a-fA-F]{64})`, "m"))![1] as `0x${string}`).address;
console.log(`Agent wallet (Altana, EIP-7702 on the owner key): ${addr("OWNER_PRIVATE_KEY")}`);
console.log(`Gate PayTo address:                              ${addr("SELLER_PRIVATE_KEY")}`);
