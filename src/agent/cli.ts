// Darban agent CLI.
//   npm run agent -- status
//   npm run agent -- grant                                      (owner) cap + allowlist + expiry, onchain
//   npm run agent -- check <address> [--as B] [--unverified] [--unpaid] [--gate URL]
//   npm run agent -- pay <address> <usd> [--as B]               the job: check the payee, then pay inside the cap
//   npm run agent -- send <address> <usd>                       plain capped transfer (no check)
//   npm run agent -- offlist                                    a call outside the allowlist (must be refused)
//   npm run agent -- revoke                                     (owner) one transaction; the agent is stopped
import * as act from "./actions.js";

const [cmd, ...args] = process.argv.slice(2);
const flag = (f: string) => args.includes(f);
const opt = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const out = (x: unknown) => console.log(JSON.stringify(x, (_k, v) => (typeof v === "bigint" ? v.toString() : v), 2));
const as = opt("--as") as "A" | "B" | undefined;

try {
  switch (cmd) {
    case "status": out(await act.status()); break;
    case "grant": out(await act.grant()); break;
    case "check": out(await act.check(args[0], { as, unverified: flag("--unverified"), unpaid: flag("--unpaid"), gate: opt("--gate") })); break;
    case "pay": out(await act.pay(args[0], args[1], { as })); break;
    case "send": out(await act.send(args[0], args[1])); break;
    case "offlist": out(await act.offlist()); break;
    case "revoke": out(await act.revoke()); break;
    default: console.log("commands: status | grant | check <address> | pay <address> <usd> | send <address> <usd> | offlist | revoke");
  }
} catch (e) {
  console.error(`✗ ${(e as Error).message}`);
  process.exitCode = 1;
}
