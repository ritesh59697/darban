// Owner console: local only (127.0.0.1). Shows the agent's Altana session (key, cap, allowlist, expiry),
// lets the owner run the agent's job, and revoke the session in one transaction.
import express from "express";
import { readFileSync } from "node:fs";
import * as act from "../agent/actions.js";
import { env, num } from "../config.js";
import { chain } from "../chain.js";
import { fileURLToPath } from "node:url";

const app = express();
app.use(express.json());
const wrap = (fn: (b: Record<string, string>) => Promise<unknown>) => async (req: express.Request, res: express.Response) => {
  try { res.json(JSON.parse(JSON.stringify(await fn(req.body ?? {}), (_k, v) => (typeof v === "bigint" ? v.toString() : v)))); }
  catch (e) { res.status(500).json({ error: (e as Error).message }); }
};
app.get("/api/state", wrap(async () => {
  const gate = env("GATE_PUBLIC_URL");
  const ledger = await fetch(`${gate}/api/ledger`).then((r) => r.json()).catch(() => []);
  return { ...(await act.status()), gate, ledger, chainId: env("CHAIN_ID"), explorer: chain().blockExplorers!.default.url };
}));
app.post("/api/grant", wrap(() => act.grant()));
app.post("/api/revoke", wrap(() => act.revoke()));
app.post("/api/offlist", wrap(() => act.offlist()));
app.post("/api/send", wrap((b) => act.send(b.address, b.usd)));
app.post("/api/check", wrap((b) => act.check(b.address, { as: b.as as "A" | "B", unverified: b.unverified === "true" })));
app.post("/api/pay", wrap((b) => act.pay(b.address, b.usd, { as: b.as as "A" | "B" })));
app.use("/ui", express.static(fileURLToPath(new URL("../ui", import.meta.url))));
app.get("/favicon.ico", (_req, res) => res.redirect(301, "/ui/favicon.svg"));
app.get("/", (_req, res) => res.type("html").send(readFileSync(new URL("./console.html", import.meta.url), "utf8")));
app.listen(num("CONSOLE_PORT"), "127.0.0.1", () => console.log(`Owner console: http://127.0.0.1:${env("CONSOLE_PORT")}`));
