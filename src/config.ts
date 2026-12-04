// All runtime values come from env or live endpoints. Nothing about chains, tokens or prices is baked in.
import "dotenv/config";

export function env(name: string, opts: { optional?: boolean } = {}): string {
  const v = process.env[name]?.trim();
  if (!v && !opts.optional) throw new Error(`Missing ${name} in .env (see .env.example)`);
  return v ?? "";
}
export const num = (name: string) => {
  const n = Number(env(name));
  if (!Number.isFinite(n)) throw new Error(`${name} must be a number`);
  return n;
};

/**
 * Attribution codes for every tx: our own app code plus the code Loops House issued at enrollment.
 * The issued code is read from env as given (it is not derived from the repo, and changes if the team changes).
 */
export function attributionCodes(): string[] {
  const issued = env("ATTRIBUTION_CODE");
  if (!/^[a-z0-9_]{1,32}$/.test(issued)) {
    throw new Error(`ATTRIBUTION_CODE "${issued}" is not a valid ERC-8021 code. Copy it from the Loops House project page.`);
  }
  return [env("APP_CODE"), issued];
}

export type FacilitatorAsset = {
  asset: `0x${string}`; symbol: string; decimals: number; name: string; version: string; assetTransferMethod: string;
};

/** Reads the facilitator's live asset table and returns the one we price in. */
export async function facilitatorAsset(): Promise<{ network: string; asset: FacilitatorAsset }> {
  const url = `${env("X402_FACILITATOR_URL")}/supported`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  const body = (await res.json()) as { kinds: { network: string; scheme: string; extra?: { supportedAssets?: FacilitatorAsset[] } }[] };
  const network = `eip155:${env("CHAIN_ID")}`;
  const kind = body.kinds.find((k) => k.network === network && k.scheme === "exact");
  const asset = kind?.extra?.supportedAssets?.find((a) => a.symbol === env("X402_ASSET"));
  if (!asset) throw new Error(`Facilitator does not list ${env("X402_ASSET")} on ${network}`);
  return { network, asset };
}

/** USD figure → base units at the asset's live decimals (string math, no float drift). */
export function usdToUnits(usd: string, decimals: number): bigint {
  const [whole, frac = ""] = usd.split(".");
  return BigInt(whole + frac.padEnd(decimals, "0").slice(0, decimals));
}
