// Altana client + the owner's wallet + the agent's session, all from env/state. Every tx carries our tags.
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { createClient, signerFromPrivateKey, serializeSession, deserializeSession, networkByChainId, type Session, type SerializedSession } from "@altananetwork/sdk";
import { env, attributionCodes } from "../config.js";

export function altana() {
  const network = networkByChainId(Number(env("CHAIN_ID")));
  if (!network) throw new Error(`Altana has no config for chain ${env("CHAIN_ID")}`);
  return createClient({
    chains: [network],
    appCode: attributionCodes(), // throws if the Loops House tag is missing or doesn't match the repo
    agentIdentity: {
      name: "Darban",
      description: "Doorkeeper for agent payments on Celo: checks a counterparty (Self Agent ID, ERC-8004, Altana spend caps) before it pays, and sells that check over x402 to human-backed agents.",
      endpoint: env("GATE_PUBLIC_URL"),
    },
  });
}

export const ownerSigner = () => signerFromPrivateKey(env("OWNER_PRIVATE_KEY") as `0x${string}`);

const FILE = "state/session.json";
type Stored = { session: SerializedSession; key: `0x${string}`; grantTx?: string };

export function saveSession(session: Session, key: `0x${string}`, grantTx?: string) {
  if (!existsSync("state")) mkdirSync("state");
  writeFileSync(FILE, JSON.stringify({ session: serializeSession(session), key, grantTx } satisfies Stored, null, 2));
  chmodSync(FILE, 0o600);
}
export function loadSession(): { session: Session; stored: Stored } | null {
  if (!existsSync(FILE)) return null;
  const stored = JSON.parse(readFileSync(FILE, "utf8")) as Stored;
  return { session: deserializeSession(stored.session, signerFromPrivateKey(stored.key)), stored };
}
