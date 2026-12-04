// Drives the real Darban app on Celo mainnet and records it (adapted from the Sluice demo pipeline).
// Each scene lasts at least as long as its narration; waits for chain confirmation are marked as fast-forward
// ranges, which merge.mjs speeds up (and the on-screen badge says so). Scene times go to out/timeline.json.
// Inputs (env, set by render.sh): LIVE_URL, CONSOLE_URL, EXPLORER_UI, AGENT_ID, REPO_URL, REPO_ROOT, OUT_DIR,
// VIEW_W, VIEW_H, LEAD_MS, TAIL_MS, PAYEE_VERIFIED, PAYEE_UNVERIFIED.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, readdirSync, renameSync, rmSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const env = (k) => { if (!process.env[k]) throw new Error(`Set ${k} (render.sh does this)`); return process.env[k]; };
const LIVE = env("LIVE_URL"), CONSOLE = env("CONSOLE_URL"), EXPLORER = env("EXPLORER_UI"), AGENT_ID = env("AGENT_ID");
const REPO = env("REPO_URL"), ROOT = env("REPO_ROOT"), OUT = env("OUT_DIR");
const W = Number(env("VIEW_W")), H = Number(env("VIEW_H")), LEAD = Number(env("LEAD_MS")), TAIL = Number(env("TAIL_MS"));
const GOOD = env("PAYEE_VERIFIED"), BAD = env("PAYEE_UNVERIFIED");

const { scenes } = JSON.parse(readFileSync(new URL("./scenes.json", import.meta.url), "utf8"));
const durations = JSON.parse(readFileSync(join(OUT, "audio", "durations.json"), "utf8"));
const proofTxs = {};
// DRY=1 rehearses the script without spending: spending buttons are hovered, not clicked (DRY_PAYOUT stands in).
const DRY = process.env.DRY === "1";

const browser = await chromium.launch();
const vidDir = join(OUT, "raw");
rmSync(vidDir, { recursive: true, force: true });
mkdirSync(vidDir, { recursive: true });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, colorScheme: "light", recordVideo: { dir: vidDir, size: { width: W, height: H } } });

// Overlays only (cursor, caption, highlight ring, cards, fast-forward badge); the app itself is untouched.
await ctx.addInitScript(() => {
  const ready = () => {
    if (document.getElementById("__rec")) return;
    const root = document.createElement("div");
    root.id = "__rec";
    root.innerHTML = `
      <style>
        #__cur { position: fixed; left: 0; top: 0; z-index: 2147483647; pointer-events: none; width: 22px; height: 22px; transform: translate(-100px,-100px); filter: drop-shadow(0 1px 2px rgba(0,0,0,.35)); }
        #__cur.down svg { transform: scale(.85); transform-origin: 2px 2px; }
        #__cap { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 2147483646; pointer-events: none; max-width: 80%;
          padding: 12px 22px; border-radius: 12px; background: rgba(20,19,16,.92); color: #efece4; font: 500 22px/1.35 "Instrument Sans", system-ui, sans-serif;
          text-align: center; opacity: 0; transition: opacity .35s; }
        #__cap.on { opacity: 1; }
        #__ff { position: fixed; right: 24px; top: 20px; z-index: 2147483646; pointer-events: none; padding: 8px 14px; border-radius: 999px; background: #a4532a; color: #fbfaf7;
          font: 500 15px/1 "JetBrains Mono", ui-monospace, monospace; display: none; }
        #__ff.on { display: block; }
        #__ring { position: fixed; z-index: 2147483645; pointer-events: none; border: 3px solid #a4532a; border-radius: 14px; box-shadow: 0 0 0 9999px rgba(20,19,16,.16); opacity: 0; transition: all .45s ease; }
        #__ring.on { opacity: 1; }
        #__card { position: fixed; inset: 0; z-index: 2147483644; background: #f3f1eb; color: #0e0d0b; display: none; flex-direction: column; justify-content: center; padding: 0 9vw; font-family: "Instrument Sans", system-ui, sans-serif; }
        #__card.on { display: flex; }
        #__card .k { font: 500 15px/1 "JetBrains Mono", ui-monospace, monospace; letter-spacing: .12em; text-transform: uppercase; color: #a4532a; }
        #__card h1 { font: 500 104px/1 "Bricolage Grotesque", system-ui, sans-serif; letter-spacing: -.03em; margin: 22px 0 26px; }
        #__card p { font-size: 30px; line-height: 1.4; max-width: 34ch; margin: 0 0 14px; color: #3a3833; }
        #__card .s { font: 500 19px/1.6 "JetBrains Mono", ui-monospace, monospace; color: #6b675e; max-width: none; margin: 0; }
      </style>
      <div id="__card"></div><div id="__ring"></div><div id="__cap"></div><div id="__ff">⏩ waiting for Celo · sped up</div>
      <div id="__cur"><svg width="22" height="22" viewBox="0 0 22 22"><path d="M2 2 L2 18 L6.5 13.8 L9.6 20.5 L12.4 19.3 L9.4 12.7 L15.5 12.7 Z" fill="#0e0d0b" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg></div>`;
    document.documentElement.appendChild(root);
    const cur = document.getElementById("__cur");
    const at = window.__curAt || [-100, -100];
    cur.style.transform = `translate(${at[0]}px,${at[1]}px)`;
    addEventListener("mousemove", (e) => { window.__curAt = [e.clientX, e.clientY]; cur.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }, true);
    addEventListener("mousedown", () => cur.classList.add("down"), true);
    addEventListener("mouseup", () => cur.classList.remove("down"), true);
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", ready); else ready();
});

const page = await ctx.newPage();
page.on("dialog", (d) => d.accept()); // the console asks "Revoke the agent's session?"
const t0 = Date.now();
const now = () => Date.now() - t0;
const wait = (ms) => page.waitForTimeout(ms);
let mouse = [W / 2, H / 2];

const moveTo = async (x, y, ms = 900) => {
  const steps = Math.max(12, Math.round(ms / 16)); const [sx, sy] = mouse;
  for (let i = 1; i <= steps; i++) { const t = i / steps, e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; await page.mouse.move(sx + (x - sx) * e, sy + (y - sy) * e); }
  mouse = [x, y];
};
const center = async (loc) => { const b = await loc.boundingBox(); if (!b) throw new Error("element not visible"); return [b.x + b.width / 2, b.y + b.height / 2]; };
const hover = async (loc, ms) => { const [x, y] = await center(loc); await moveTo(x, y, ms); };
const click = async (loc) => { await loc.scrollIntoViewIfNeeded(); await hover(loc, 900); await wait(300); await page.mouse.down(); await wait(90); await page.mouse.up(); };
const typeInto = async (loc, text) => { await click(loc); await loc.fill(""); await page.keyboard.type(text, { delay: 18 }); };
const setBox = async (loc, on) => { if ((await loc.isChecked()) !== on) await click(loc); };
const scrollToY = (y, ms = 1400) => page.evaluate(([y, ms]) => new Promise((done) => {
  document.documentElement.style.scrollBehavior = "auto";
  const s = scrollY, d = Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight)) - s, t0 = performance.now();
  const f = (t) => { const k = Math.min(1, (t - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; scrollTo(0, s + d * e); k < 1 ? requestAnimationFrame(f) : done(); };
  requestAnimationFrame(f);
}), [y, ms]);
const scrollToEl = async (loc, offset = 90, ms) => { const top = await loc.evaluate((el) => el.getBoundingClientRect().top + scrollY); await scrollToY(top - offset, ms); };
let currentCaption = "";
const caption = (text) => (currentCaption = text, page.evaluate((t) => { const c = document.getElementById("__cap"); if (!c) return; if (t) { c.textContent = t; c.classList.add("on"); } else c.classList.remove("on"); }, text));
const ring = async (loc, pad = 8) => {
  if (!loc) return page.evaluate(() => document.getElementById("__ring")?.classList.remove("on"));
  const b = await loc.boundingBox();
  await page.evaluate(([b, pad]) => { const r = document.getElementById("__ring"); Object.assign(r.style, { left: `${b.x - pad}px`, top: `${b.y - pad}px`, width: `${b.width + pad * 2}px`, height: `${b.height + pad * 2}px` }); r.classList.add("on"); }, [b, pad]);
};
const card = (html) => page.evaluate((h) => { const c = document.getElementById("__card"); if (h) { c.innerHTML = h; c.classList.add("on"); } else c.classList.remove("on"); }, html);
const goto = async (url) => { await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90_000 }); await page.evaluate(() => document.fonts.ready); await caption(currentCaption); };

// Fast-forward ranges: real waits for Celo, sped up in the merge and badged on screen.
let ffRanges = [];
const fastForward = async (fn) => {
  await page.evaluate(() => document.getElementById("__ff")?.classList.add("on"));
  const a = now();
  try { return await fn(); } finally {
    const b = now();
    await page.evaluate(() => document.getElementById("__ff")?.classList.remove("on"));
    if (b - a > 1500) ffRanges.push([a / 1000, b / 1000]);
  }
};
const $ = (id) => page.locator(`#${id}`);
const result = () => $("result").locator(".result");
const awaitResult = async (re, timeout = 240_000) => {
  await result().filter({ hasText: re }).first().waitFor({ timeout });
  await scrollToEl(page.locator("#payee"), 300, 700);
};
const toJob = () => scrollToEl(page.locator("#payee"), 300, 1000);
const resultTx = async (label) => {
  const row = label ? $("result").locator("div", { hasText: label }).last() : result();
  const href = await row.locator("a.tx").first().getAttribute("href").catch(() => null);
  return href ? href.split("/").pop() : null;
};

// A terminal on the Darban tokens that runs real commands from the repo and streams their output.
const terminal = async (title) => {
  await page.setContent(`<!doctype html><html><head><link rel="stylesheet" href="${LIVE}/ui/tokens.css"><style>
    body { background: #141310; margin: 0; height: 100vh; display: grid; place-items: center; }
    .t { width: 86vw; height: 76vh; background: #0c0b09; border: 1px solid #2a2823; border-radius: 16px; box-shadow: 0 20px 60px #0008; display: flex; flex-direction: column; overflow: hidden; }
    .bar { display: flex; gap: 8px; align-items: center; padding: 14px 18px; border-bottom: 1px solid #2a2823; color: #efece48c; font: 500 13px "JetBrains Mono", ui-monospace, monospace; }
    .bar i { width: 11px; height: 11px; border-radius: 50%; background: #3a3833; display: inline-block; }
    pre { flex: 1; margin: 0; padding: 22px 26px; color: #efece4; font: 15.5px/1.6 "JetBrains Mono", ui-monospace, monospace; white-space: pre-wrap; overflow-wrap: anywhere; overflow: hidden; }
    .c { color: #e0a47e; } .ok { color: #8fd19e; }
  </style></head><body><div class="t"><div class="bar"><i></i><i></i><i></i><span style="margin-left:10px">${title}</span></div><pre id="o"></pre></div></body></html>`);
  await page.waitForLoadState("load").catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await caption(currentCaption);
};
const termWrite = (text, cls) => page.evaluate(([t, cls]) => {
  const o = document.getElementById("o"); const s = document.createElement("span"); if (cls) s.className = cls; s.textContent = t; o.appendChild(s);
  while (o.scrollHeight > o.clientHeight && o.firstChild) o.removeChild(o.firstChild);
}, [text, cls]);
const runCmd = async (cmd, args) => {
  await termWrite("$ ", "c");
  for (const ch of [cmd, ...args].join(" ")) { await termWrite(ch); await wait(14); }
  await termWrite("\n");
  const p = spawn(cmd, args, { cwd: ROOT, env: process.env });
  const lines = [];
  p.stdout.on("data", (d) => lines.push(d.toString())); p.stderr.on("data", () => {});
  await new Promise((r) => p.on("close", r));
  for (const l of lines.join("").split("\n").filter(Boolean)) { await termWrite(l + "\n", /^OK|CONFIRMED/.test(l) ? "ok" : ""); await wait(120); }
  await termWrite("\n");
};

const actions = {
  async title() {},
  async problem() {
    await card("");
    await wait(900);
    await hover(page.locator("h1").first(), 1200);
    await wait(3500);
    const how = page.locator("#how");
    await scrollToEl(how, 70, 2600);
    await wait(1200);
    const items = how.locator("li, .step, article");
    const n = Math.min(3, await items.count());
    for (let i = 0; i < n; i++) { await hover(items.nth(i), 1000); await wait(1400); }
  },
  async grant() {
    if (DRY) { await goto(CONSOLE); await page.locator("#wallet").filter({ hasText: /^0x/ }).waitFor({ timeout: 60_000 }); await hover($("grant"), 900); await ring(page.locator("#session")); await wait(1500); await ring(null); return; }
    await goto(CONSOLE);
    await page.locator("#wallet").filter({ hasText: /^0x/ }).waitFor({ timeout: 60_000 });
    await wait(1200);
    await click($("grant"));
    await fastForward(() => awaitResult(/Session granted onchain|Something went wrong/));
    const ok = await result().filter({ hasText: "Session granted onchain" }).count();
    if (!ok) throw new Error("grant failed: " + (await result().innerText()));
    proofTxs.grant = await resultTx("");
    await page.locator("#sessChip .chip.ok").waitFor({ timeout: 60_000 });
    const sess = page.locator("#session");
    await ring(sess);
    for (const dt of ["Spend cap", "Allowlist", "Expires"]) { await hover(sess.locator("dt", { hasText: dt }), 900); await wait(1500); }
    await ring(null);
  },
  async unverified() {
    await toJob();
    await typeInto($("payee"), BAD);
    await setBox($("asB"), false); await setBox($("unverified"), true);
    await click($("check"));
    await awaitResult(/Gate answered|Something went wrong/, 120_000);
    await ring(result()); await wait(1800); await ring(null);
  },
  async pay() {
    if (DRY) { await typeInto($("payee"), GOOD); await hover($("pay"), 900); proofTxs.payout = process.env.DRY_PAYOUT; return; }
    await toJob();
    await setBox($("unverified"), false); await setBox($("asB"), false);
    await typeInto($("payee"), GOOD);
    await click($("pay"));
    await fastForward(() => awaitResult(/Paid |Not paid|Something went wrong/));
    if (!(await result().filter({ hasText: /^Paid |Paid / }).count())) throw new Error("pay failed: " + (await result().innerText()));
    proofTxs.payout = await resultTx("Payout");
    await ring(result()); await wait(2500); await ring(null);
    await scrollToEl($("ledger"), 160, 1000); await wait(1400); await toJob();
  },
  async refuse() {
    await toJob();
    await setBox($("unverified"), false);
    if (DRY) { await hover($("pay"), 900); return; }
    await typeInto($("payee"), BAD);
    await setBox($("asB"), true);
    await click($("pay"));
    await fastForward(() => awaitResult(/Paid |Not paid|Something went wrong/));
    await ring(result()); await wait(2200); await ring(null);
  },
  async limit() {
    await toJob();
    await setBox($("unverified"), false);
    await setBox($("asB"), false);
    await click($("check"));
    await awaitResult(/Gate answered|Something went wrong/, 120_000);
    await ring(result()); await wait(2500); await ring(null);
  },
  async offlist() {
    await toJob();
    await click($("offlist"));
    await awaitResult(/Refused|went through|Something went wrong/, 120_000);
    await ring(result()); await wait(1500); await ring(null);
  },
  async revoke() {
    if (DRY) { await hover($("grant"), 900); return; }
    await scrollToY(0, 600);
    await click($("revoke"));
    await fastForward(() => awaitResult(/Session revoked|Revoke failed|Something went wrong/));
    proofTxs.revoke = await resultTx("");
    await page.locator("#sessChip .chip.bad").waitFor({ timeout: 60_000 }).catch(() => {});
    await wait(1200);
    await toJob();
    await typeInto($("payee"), GOOD);
    await click($("direct")); // straight from the session key, no door: the revoked key itself must refuse
    await awaitResult(/moved|Not sent|Something went wrong/, 120_000);
    if (await result().filter({ hasText: "moved" }).count()) throw new Error("transfer went through after revoke");
    await ring(result()); await wait(2200); await ring(null);
  },
  async proof() {
    if (!proofTxs.payout) throw new Error("no payout tx captured");
    await goto(`${EXPLORER}/tx/${proofTxs.payout}`);
    await page.getByText("Tokens transferred").first().waitFor({ timeout: 60_000 }).catch(() => {});
    await page.evaluate(() => { for (const el of document.querySelectorAll("*")) if (el.children.length === 0 && el.textContent.trim() === "Sponsored") { let r = el; for (let i = 0; i < 4 && r.parentElement; i++) r = r.parentElement; r.style.display = "none"; } });
    await wait(800);
    const tt = page.getByText("Tokens transferred", { exact: true }).locator("visible=true").first();
    if (await tt.count()) { await scrollToEl(tt, 300, 1400); await hover(tt, 900).catch(() => {}); }
    await wait(2500);
    await terminal("darban · Celo mainnet proof");
    await runCmd("npm", ["run", "-s", "tag:verify", "--", proofTxs.payout]);
    await runCmd("npm", ["run", "-s", "agent:uri", "--", AGENT_ID, "--dry"]);
  },
  async outside() {
    await goto(`${LIVE}/try`);
    await wait(1500);
    await scrollToEl(page.locator("#s1"), 120, 1800); await wait(1800);
    await goto(`${LIVE}/guide`);
    await wait(1200);
    await scrollToY(H * 0.8, 2200);
  },
  async end() {
    await moveTo(W + 40, H + 40, 600);
    await card(`<span class="k">Celo · Agents Open for Business</span><h1>Darban</h1>
      <p>Self Agent ID decides who is served. Altana decides what the agent can spend.</p>
      <p class="s">${LIVE.replace(/^https?:\/\//, "")}</p>
      <p class="s">${REPO.replace(/^https?:\/\//, "")}</p>
      <p class="s">ERC-8004 agent #${AGENT_ID} · Celo mainnet · real transactions</p>`);
  },
};

// Pre-roll: live landing page with the title card; the merge trims everything before the first scene.
await page.goto(`${LIVE}/`, { waitUntil: "domcontentloaded", timeout: 120_000 });
await page.evaluate(() => document.fonts.ready);
await card(`<span class="k">Celo · Agents Open for Business</span><h1>Darban</h1>
  <p>A doorkeeper for agent payments on Celo.</p>
  <p class="s">Self Agent ID · Altana smart agentic wallet · x402 · ERC-8004</p>`);
await wait(800);

const timeline = [];
for (const s of scenes) {
  if (!actions[s.id]) throw new Error(`No action for scene ${s.id}`);
  const start = now(); ffRanges = [];
  await caption(s.caption);
  await actions[s.id]();
  const left = start + LEAD + durations[s.id] * 1000 + TAIL - now();
  if (left > 0) await wait(left);
  timeline.push({ id: s.id, start: start / 1000, end: now() / 1000, ff: ffRanges });
  console.log(`${s.id}: ${(start / 1000).toFixed(1)}s → ${(now() / 1000).toFixed(1)}s (voice ${durations[s.id].toFixed(1)}s${ffRanges.length ? `, ff ${ffRanges.map(([a, b]) => (b - a).toFixed(1) + "s").join("+")}` : ""})`);
}
await caption("");
await ctx.close();
await browser.close();
const [file] = readdirSync(vidDir).filter((f) => f.endsWith(".webm"));
renameSync(join(vidDir, file), join(OUT, "screen.webm"));
writeFileSync(join(OUT, "timeline.json"), JSON.stringify(timeline, null, 2));
writeFileSync(join(OUT, "proof-txs.json"), JSON.stringify(proofTxs, null, 2));
console.log("txs", JSON.stringify(proofTxs));
