// Append-only local record of what the Gate did, so the dashboard and README can show it.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
const DIR = "state", FILE = `${DIR}/gate-ledger.jsonl`;
export type Entry = { at: string; kind: "served" | "turned_away" | "limited" | "settled"; [k: string]: unknown };
export function record(e: Omit<Entry, "at">) {
  if (!existsSync(DIR)) mkdirSync(DIR);
  appendFileSync(FILE, JSON.stringify({ at: new Date().toISOString(), ...e }) + "\n");
}
export function entries(limit: number): Entry[] {
  if (!existsSync(FILE)) return [];
  return readFileSync(FILE, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)).slice(-limit).reverse();
}
