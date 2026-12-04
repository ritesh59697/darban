// Browser side of /try: an outside user runs one real job with their own passkey wallet.
// Nothing here holds our keys. The passkey (admin) stays in the user's device keychain; the agent's session key is
// generated in this tab and kept in this browser only. Every value comes from /api/config (env on the server).
import {
  createClient, networkByChainId, signerFromPrivateKey, serializeSession, deserializeSession, getKeys,
  type Session, type SerializedSession, type Signer,
} from "@altananetwork/sdk";
import { verifyTx } from "@celo/attribution-tags";
import { createPublicClient, defineChain, encodeFunctionData, erc20Abi, formatUnits, getAddress, http, isAddress, parseUnits, type Address, type Hex } from "viem";
import { generatePrivateKey } from "viem/accounts";
import { checkCounterpartyWith } from "../check-core.js";

export type Config = {
  chainId: number; chainName: string; rpcUrl: string; explorer: string; selfApiUrl: string; appCodes: string[];
  token: { address: Address; symbol: string; decimals: number }; native: { symbol: string; decimals: number };
  capDefaultUsd: string; period: string; ttlHours: number; rpName: string;
};

const LS = { wallet: "darban.try.wallet", session: "darban.try.session" };
const store = {
  get<T>(k: string): T | null { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : null; } catch { return null; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: state lives on chain anyway */ } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
type StoredSession = { session: SerializedSession; key: Hex; grantTx?: string };

export async function boot() {
  const cfg = (await (await fetch("/api/config")).json()) as Config;
  const chain = defineChain({
    id: cfg.chainId, name: cfg.chainName, nativeCurrency: { name: cfg.native.symbol, ...cfg.native },
    rpcUrls: { default: { http: [cfg.rpcUrl] } }, blockExplorers: { default: { name: "explorer", url: cfg.explorer } },
  });
  const pc = createPublicClient({ chain, transport: http(cfg.rpcUrl) });
  const base = networkByChainId(cfg.chainId);
  if (!base) throw new Error(`Altana has no config for chain ${cfg.chainId}`);
  // Celo only: the relay rejects the Ethereum provisioning leg for Celo wallets (see HACKATHON.md).
  const client = createClient({ chains: [{ ...base, provisionAlso: undefined }], appCode: cfg.appCodes, agentIdentity: false });
  const token = getAddress(cfg.token.address);

  let admin: { address: Address; signer: Signer } | null = null;

  /** The user's wallet address, if this browser has made or recovered one. */
  const walletAddress = () => store.get<{ address: Address }>(LS.wallet)?.address ?? null;

  async function createWallet() {
    const w = await client.createPasskeyWallet({ name: cfg.rpName });
    admin = { address: w.address, signer: w.signer };
    store.set(LS.wallet, { address: w.address });
    return w.address;
  }
  /** Re-attach the passkey (one OS prompt). Works in a fresh browser: the passkey itself names the wallet. */
  async function unlock() {
    if (admin) return admin;
    const w = await client.recoverFromPasskey({});
    admin = { address: w.address, signer: w.signer };
    store.set(LS.wallet, { address: w.address });
    return admin;
  }

  async function balances(address: Address) {
    const [n, t] = await Promise.all([
      pc.getBalance({ address }),
      pc.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [address] }),
    ]);
    return { native: formatUnits(n, cfg.native.decimals), token: formatUnits(t, cfg.token.decimals) };
  }

  function grantArgs(a: { address: Address; signer: Signer }, capUsd: string, hours: number, sessionSigner: Signer) {
    return {
      wallet: { address: a.address }, signer: a.signer, sessionSigner,
      permissions: {
        calls: [{ to: token }],                                                                   // allowlist: the stablecoin only
        spend: [{ token, limit: parseUnits(capUsd, cfg.token.decimals), period: cfg.period }], // onchain cap per period
      },
      expiry: Math.floor(Date.now() / 1000) + Math.round(hours * 3600),
      feeToken: token,
    } as unknown as Parameters<typeof client.grantSession>[0];
  }

  /** What the grant needs in the native token, from the relay's own quote. Reads only. */
  async function grantNeeds(address: Address) {
    const tmp = signerFromPrivateKey(generatePrivateKey());
    // A quote needs a signer object but signs nothing; a throwaway key stands in for the passkey here.
    const q = await client.quoteGrantSession(grantArgs({ address, signer: tmp }, cfg.capDefaultUsd, cfg.ttlHours, tmp));
    const native = q.balances.find((b) => /^0x0{40}$/i.test(b.token));
    const reason = q.lines.map((l) => (l as { reason?: string }).reason).find(Boolean);
    // The relay's own sentence carries the figure it will actually ask for (it is higher than the bare fee); prefer it.
    const fromReason = Number(/needs about ([\d.]+)/.exec(reason ?? "")?.[1] ?? 0);
    const fromQuote = native ? Number(formatUnits(BigInt(native.needed), cfg.native.decimals)) : 0;
    return {
      nativeNeeded: String(Math.max(fromReason, fromQuote)),
      sufficient: q.balances.every((b) => b.sufficient), reason,
    };
  }

  async function grant(capUsd: string, hours: number) {
    const a = await unlock();
    const key = generatePrivateKey();
    const session = await client.grantSession(grantArgs(a, capUsd, hours, signerFromPrivateKey(key)));
    const grantTx = (session as Session & { transactionHash?: string }).transactionHash;
    store.set(LS.session, { session: serializeSession(session), key, grantTx } satisfies StoredSession);
    return { publicKey: session.publicKey, grantTx };
  }

  function localSession(): { session: Session; stored: StoredSession } | null {
    const s = store.get<StoredSession>(LS.session);
    return s ? { session: deserializeSession(s.session, signerFromPrivateKey(s.key)), stored: s } : null;
  }

  /** Sessions the account holds onchain right now (works with no local state). */
  async function onchainSessions(address: Address) {
    const code = await pc.getCode({ address });
    if (!code || code === "0x") return [];
    const { keys } = await getKeys(pc as never, address).catch(() => ({ keys: [] as never[] }));
    const now = Math.floor(Date.now() / 1000);
    return keys.filter((k) => !k.isSuperAdmin && (k.expiry === 0 || k.expiry > now)).map((k) => ({ publicKey: k.publicKey, expiry: k.expiry }));
  }

  const check = (payee: string) => checkCounterpartyWith({ pc: pc as never, selfApiUrl: cfg.selfApiUrl, chainId: cfg.chainId }, payee);

  /** The job: the agent checks the payee at the door, and pays only if a verified human or an ERC-8004 agent stands behind it. */
  async function payJob(payee: string, usd: string) {
    if (!isAddress(payee)) throw new Error("That is not a Celo address.");
    const s = localSession();
    if (!s) throw new Error("No session in this browser. Grant one first.");
    const report = await check(payee);
    const ok = report.verdict.humanBacked || report.verdict.hasAgentIdentity;
    if (!ok) return { paid: false as const, report };
    const res = await client.execute({
      session: s.session,
      calls: [{ to: token, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [getAddress(payee), parseUnits(usd, cfg.token.decimals)] }) }],
      feeToken: token,
    });
    if (res.status !== "CONFIRMED") throw new Error(`The payment did not confirm (${res.status}). Nothing was paid if no transaction link appears.`);
    return { paid: true as const, report, tx: res.transactionHash! };
  }

  /** Reads the attribution tag back from the chain, as Loops House does. */
  async function tagOf(hash: Hex) {
    const d = await verifyTx({ client: pc as never, hash });
    return d ? { codes: d.codes, sender: (d as { sender?: string }).sender } : null;
  }

  async function revoke(publicKey?: Hex) {
    const a = await unlock();
    const target = publicKey ?? localSession()?.session.publicKey;
    if (!target) throw new Error("No session to revoke.");
    const res = await client.revokeSession({ wallet: { address: a.address }, signer: a.signer, session: target, feeToken: token });
    if (!publicKey || publicKey === localSession()?.session.publicKey) store.del(LS.session);
    return { status: res.status, tx: res.transactionHash };
  }

  /** Owner sends their own stablecoin out (passkey-signed, tagged like every execute). */
  async function withdraw(to: string, amount: string) {
    if (!isAddress(to)) throw new Error("That is not a Celo address.");
    const a = await unlock();
    const res = await client.execute({
      wallet: { address: a.address }, signer: a.signer,
      calls: [{ to: token, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [getAddress(to), parseUnits(amount, cfg.token.decimals)] }) }],
      feeToken: token,
    } as unknown as Parameters<typeof client.execute>[0]);
    if (res.status !== "CONFIRMED") throw new Error(`The transfer did not confirm (${res.status}).`);
    return { tx: res.transactionHash! };
  }

  return { withdraw, cfg, walletAddress, createWallet, unlock, balances, grantNeeds, grant, localSession, onchainSessions, check, payJob, tagOf, revoke };
}

(window as unknown as { darban: { boot: typeof boot } }).darban = { boot };
