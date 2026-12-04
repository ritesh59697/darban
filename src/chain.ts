import { createPublicClient, http, defineChain, type Chain } from "viem";
import * as chains from "viem/chains";
import { env } from "./config.js";

export function chain(): Chain {
  const id = Number(env("CHAIN_ID"));
  const known = Object.values(chains).find((c) => typeof c === "object" && c && "id" in c && c.id === id) as Chain | undefined;
  if (!known) throw new Error(`viem has no chain ${id}`);
  return defineChain({ ...known, rpcUrls: { default: { http: [env("RPC_URL")] } } });
}

export const publicClient = () => createPublicClient({ chain: chain(), transport: http(env("RPC_URL")) });
