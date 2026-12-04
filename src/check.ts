// Node wrapper: the counterparty check with its reads taken from env. The logic lives in check-core.ts (shared with the browser page).
import { env } from "./config.js";
import { publicClient } from "./chain.js";
import { checkCounterpartyWith } from "./check-core.js";
export { checkCounterpartyWith } from "./check-core.js";

export const checkCounterparty = (raw: string) =>
  checkCounterpartyWith({ pc: publicClient() as never, selfApiUrl: env("SELF_API_URL"), chainId: Number(env("CHAIN_ID")) }, raw);
