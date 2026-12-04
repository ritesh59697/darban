// Agent actions shared by the CLI and the owner console. The owner grants and revokes; the agent only holds the session key.
import { encodeFunctionData, erc20Abi, formatUnits, getAddress } from "viem";
import { generatePrivateKey } from "viem/accounts";
import { signerFromPrivateKey } from "@altananetwork/sdk";
import { env, num, facilitatorAsset, usdToUnits } from "../config.js";
import { publicClient } from "../chain.js";
import { checkCounterparty } from "../check.js";
import { altana, ownerSigner, saveSession, loadSession } from "./altana.js";
import { buyCheck, selfAgent } from "./pay-gate.js";

export const explorer = (tx?: string) => (tx ? `${publicClient().chain!.blockExplorers!.default.url}/tx/${tx}` : undefined);

const client = altana();
const wallet = await client.createWallet({ signer: ownerSigner() });
const { asset } = await facilitatorAsset();
const token = getAddress(asset.asset);

function requireSession() {
  const s = loadSession();
  if (!s) throw new Error("No session granted yet: the owner runs grant first");
  return s.session;
}

export async function status() {
  const pc = publicClient();
  const [celo, stable] = await Promise.all([
    pc.getBalance({ address: wallet.address }),
    pc.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [wallet.address] }),
  ]);
  const loaded = loadSession();
  return {
    wallet: wallet.address,
    asset: { symbol: asset.symbol, address: token, decimals: asset.decimals },
    balances: { CELO: formatUnits(celo, 18), [asset.symbol]: formatUnits(stable, asset.decimals) },
    agentSession: loaded ? {
      publicKey: loaded.session.publicKey,
      expiry: new Date(loaded.session.expiry * 1000).toISOString(),
      allowlist: (loaded.stored.session.permissions.calls ?? []).map((c) => ("to" in c ? c.to : c.signature)),
      caps: (loaded.stored.session.permissions.spend ?? []).map((c) => ({ ...c, limit: formatUnits(BigInt(c.limit), asset.decimals) })),
      grantTx: explorer(loaded.stored.grantTx),
    } : null,
    onchain: await checkCounterparty(wallet.address),
  };
}

export async function grant() {
  const key = generatePrivateKey();
  const cap = usdToUnits(env("SESSION_CAP_USD"), asset.decimals);
  const session = await client.grantSession({
    wallet,
    signer: ownerSigner(),
    sessionSigner: signerFromPrivateKey(key),
    permissions: {
      calls: [{ to: token }],                                                  // allowlist: only the stablecoin contract
      spend: [{ token, limit: cap, period: env("SESSION_PERIOD") as "day" }], // onchain cap; relay fees come out of it too
    },
    expiry: Math.floor(Date.now() / 1000) + num("SESSION_TTL_HOURS") * 3600,
    feeToken: token,
    x402Tokens: [token],                                                       // lets the session sign x402 (EIP-3009) payments
  } as Parameters<typeof client.grantSession>[0]);
  saveSession(session, key, session.transactionHash);
  return { granted: session.publicKey, tx: explorer(session.transactionHash), agentIdentities: (session as { agentIdentities?: unknown }).agentIdentities };
}

export async function check(subject: string, o: { as?: "A" | "B"; unverified?: boolean; unpaid?: boolean; gate?: string } = {}) {
  return buyCheck({ session: o.unpaid ? null : requireSession(), agent: o.unverified ? null : selfAgent(o.as ?? "A"), subject: getAddress(subject), gate: o.gate });
}

/** The job: check the payee at the door (paid over x402), then pay it inside the session cap. */
export async function pay(to: string, usd: string, o: { as?: "A" | "B" } = {}) {
  const payee = getAddress(to);
  const r = await check(payee, o);
  if (r.status !== 200) return { paid: false, reason: `the check was refused (${r.status})`, check: r };
  const verdict = (r.body as { verdict: { humanBacked: boolean; hasAgentIdentity: boolean } }).verdict;
  const rule = env("PAYEE_RULE", { optional: true }) || "human-or-identity";
  const ok = rule === "human" ? verdict.humanBacked : verdict.humanBacked || verdict.hasAgentIdentity;
  if (!ok) return { paid: false, reason: `payee fails the owner's rule "${rule}"`, check: r };
  const res = await client.execute({
    session: requireSession(),
    calls: [{ to: token, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [payee, usdToUnits(usd, asset.decimals)] }) }],
    feeToken: token,
  });
  return { paid: res.status === "CONFIRMED", amount: `${usd} ${asset.symbol}`, payee, status: res.status, statusCode: res.statusCode, tx: explorer(res.transactionHash), check: r };
}

/** A plain transfer from the session, no door check. Used to prove the tag on an execute tx. */
export async function send(to: string, usd: string) {
  const payee = getAddress(to);
  const res = await client.execute({
    session: requireSession(),
    calls: [{ to: token, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [payee, usdToUnits(usd, asset.decimals)] }) }],
    feeToken: token,
  });
  return { sent: res.status === "CONFIRMED", amount: `${usd} ${asset.symbol}`, payee, status: res.status, statusCode: res.statusCode, hash: res.transactionHash, tx: explorer(res.transactionHash) };
}

/** Tries a call outside the allowlist. The account must refuse it. */
export async function offlist() {
  const sup = (await (await fetch(`${env("X402_FACILITATOR_URL")}/supported`)).json()) as { kinds: { extra?: { supportedAssets?: { asset: string; symbol: string }[] } }[] };
  const other = sup.kinds.flatMap((k) => k.extra?.supportedAssets ?? []).find((a) => getAddress(a.asset) !== token)!;
  const res = await client.execute({
    session: requireSession(),
    calls: [{ to: getAddress(other.asset), data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [wallet.address, 0n] }) }],
    feeToken: token,
  });
  return { tried: `${other.symbol}.approve (not on the allowlist)`, status: res.status, statusCode: res.statusCode, tx: explorer(res.transactionHash) };
}

export async function revoke() {
  const res = await client.revokeSession({ wallet, signer: ownerSigner(), session: requireSession(), feeToken: token });
  return { revoked: res.status, tx: explorer(res.transactionHash) };
}
