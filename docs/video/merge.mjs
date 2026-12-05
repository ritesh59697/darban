// Cuts the pre-roll, speeds up the marked chain-confirmation waits, lays each scene's narration at its (remapped)
// start, scales to the output size and writes H.264/AAC. Adapted from the Sluice demo pipeline.
// Time outside every segment (a trimmed scene's tail) is dropped.
// A fast-forward is only compressed as far as its scene can still hold its narration (lead + voice + tail).
// Inputs (env, set by render.sh): OUT_DIR, OUT_FILE, OUT_W, OUT_H, FPS, LEAD_MS, TAIL_MS, LOUDNESS_LUFS, FF_TARGET_S.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const env = (k) => { if (!process.env[k]) throw new Error(`Set ${k}`); return process.env[k]; };
const OUT = env("OUT_DIR");
const timeline = JSON.parse(readFileSync(join(OUT, "timeline.json"), "utf8"));
const durations = JSON.parse(readFileSync(join(OUT, "audio", "durations.json"), "utf8"));
// Scenes marked "trimToVoice" in scenes.json (static ones, e.g. the title card) are cut to lead + voice + tail.
const trimIds = new Set(JSON.parse(readFileSync(new URL("./scenes.json", import.meta.url), "utf8")).scenes.filter((s) => s.trimToVoice).map((s) => s.id));
const lead = Number(env("LEAD_MS")) / 1000, tail = Number(env("TAIL_MS")) / 1000, ffTarget = Number(env("FF_TARGET_S"));
const t0 = timeline[0].start, end = timeline.at(-1).end;

// Segments over [t0, end]: speed 1 outside fast-forward ranges, factor k inside them (per scene).
const segs = [];
let cursor = t0;
for (const s of timeline) {
  const D = s.ff.reduce((a, [x, y]) => a + (y - x), 0);
  let k = 1;
  if (D > 0) {
    const need = lead + durations[s.id] + tail;                 // the scene must still hold its narration
    const outFf = Math.max(ffTarget * s.ff.length, need - ((s.end - s.start) - D), 0.1);
    k = Math.max(1, D / outFf);
  }
  for (const [a, b] of s.ff) {
    if (a > cursor) segs.push({ a: cursor, b: a, k: 1 });
    segs.push({ a, b, k });
    cursor = b;
  }
  const keepEnd = trimIds.has(s.id) && !s.ff.length ? Math.min(s.end, s.start + lead + durations[s.id] + tail) : s.end;
  if (keepEnd > cursor) segs.push({ a: cursor, b: keepEnd, k: 1 });
  cursor = Math.max(cursor, s.end);
}
const map = (t) => { let o = 0; for (const g of segs) { if (t <= g.a) break; o += (Math.min(t, g.b) - g.a) / g.k; } return o; };
const outLen = map(end);

const args = ["-y", "-v", "error", "-i", join(OUT, "screen.webm")];
const vf = [];
segs.forEach((g, i) => vf.push(`[0:v]trim=start=${g.a.toFixed(3)}:end=${g.b.toFixed(3)},setpts=(PTS-STARTPTS)/${g.k.toFixed(4)}[v${i}]`));
vf.push(`${segs.map((_, i) => `[v${i}]`).join("")}concat=n=${segs.length}:v=1:a=0,scale=${env("OUT_W")}:${env("OUT_H")}:flags=lanczos,fps=${env("FPS")},format=yuv420p[v]`);
const mix = [];
timeline.forEach((s, i) => {
  args.push("-i", join(OUT, "audio", `${s.id}.wav`));
  const ms = Math.round((map(s.start) + lead) * 1000);
  mix.push(`[${i + 1}:a]aresample=48000,adelay=${ms}:all=1[a${i}]`);
});
const filter = [...vf, ...mix,
  `${timeline.map((_, i) => `[a${i}]`).join("")}amix=inputs=${timeline.length}:normalize=0,loudnorm=I=${env("LOUDNESS_LUFS")}:TP=-1.5:LRA=11,aresample=48000,apad,atrim=0:${outLen.toFixed(3)}[a]`];
args.push("-filter_complex", filter.join(";"), "-map", "[v]", "-map", "[a]",
  "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", env("OUT_FILE"));
writeFileSync(join(OUT, "segments.json"), JSON.stringify({ segs, scenes: timeline.map((s) => ({ id: s.id, outStart: map(s.start), outEnd: map(s.end) })) }, null, 2));
const r = spawnSync("ffmpeg", args, { stdio: "inherit" });
process.exit(r.status ?? 1);
