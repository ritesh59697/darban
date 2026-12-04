// Proves, without sending anything, that the calls our Altana client builds carry the issued tag.
// Encodes with the Altana SDK (same path the client uses for appCode) and decodes with Celo's own library.
import { attributionCodes as sdkCodes, attributionTag, tagCalls, parseAttribution } from "@altananetwork/sdk";
import { fromDataSuffix } from "@celo/attribution-tags";
import { encodeFunctionData, erc20Abi, type Hex } from "viem";
import { attributionCodes, env } from "../src/config.js";

const ours = attributionCodes();
const tag = attributionTag(sdkCodes(ours));
const to = env("SELLER_PAY_TO", { optional: true }) || "0x0000000000000000000000000000000000000001";
const data = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [to as Hex, 1n] });
const [call] = tagCalls([{ to: to as Hex, data, value: 0n }], tag, { session: true });

const altanaRead = parseAttribution(call.data as Hex)?.codes ?? [];
const celoRead = (fromDataSuffix as (d: Hex) => unknown)(call.data as Hex);
const issued = env("ATTRIBUTION_CODE");
console.log("codes sent:      ", sdkCodes(ours).join(","));
console.log("Altana decodes:  ", altanaRead.join(","));
console.log("Celo lib decodes:", JSON.stringify(celoRead));
const ok = altanaRead.includes(issued) && JSON.stringify(celoRead).includes(issued);
console.log(ok ? `OK: ${issued} is on the call` : `FAIL: ${issued} missing`);
process.exit(ok ? 0 : 1);
