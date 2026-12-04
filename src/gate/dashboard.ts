// Public page of the Gate: what it sells, who it serves, and a live feed of served / turned-away agents.
import { readFileSync } from "node:fs";
type Cfg = { payTo: string; asset: string; priceUsd: string; perHumanDaily: number; chainId: string; explorer: string };
const tpl = readFileSync(new URL("./dashboard.html", import.meta.url), "utf8");
const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export function renderDashboard(c: Cfg) {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_m, k: keyof Cfg) => esc(c[k]));
}
