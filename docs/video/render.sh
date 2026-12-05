#!/usr/bin/env bash
# Renders docs/video/darban-demo.mp4: Kokoro narration, a scripted Playwright recording of the real app on Celo mainnet,
# and an ffmpeg merge. Adapted from the Sluice demo pipeline.
# Needs: ffmpeg, node, `npm install` + `npx playwright install chromium` here, the repo's .env (owner + Self agent keys),
# and a Python with kokoro + soundfile (KOKORO_PYTHON, default ./.venv/bin/python):
#   python3.11 -m venv .venv && .venv/bin/pip install kokoro soundfile && brew install espeak-ng
# Spends real funds: one grant, two x402 checks, one payout and one revoke (a few US cents of USD₮). No CELO.
set -euo pipefail
cd "$(dirname "$0")"
HERE="$PWD"; REPO_ROOT="$(git rev-parse --show-toplevel)"
cfg() { node -p "const c=require('./video.json'); $1"; }

export LIVE_URL="${LIVE_URL:-$(cfg c.liveUrl)}" EXPLORER_UI="${EXPLORER_UI:-$(cfg c.explorerUi)}" AGENT_ID="${AGENT_ID:-$(cfg c.agentId)}"
export REPO_URL="${REPO_URL:-$(git remote get-url origin | sed -E 's#\.git$##; s#^git@github.com:#https://github.com/#')}"
export OUT_DIR="${OUT_DIR:-$HERE/out}" OUT_FILE="${OUT_FILE:-$HERE/darban-demo.mp4}"
export VIEW_W="$(cfg c.view.w)" VIEW_H="$(cfg c.view.h)" OUT_W="$(cfg c.out.w)" OUT_H="$(cfg c.out.h)" FPS="$(cfg c.out.fps)"
export LOUDNESS_LUFS="$(cfg c.out.loudnessLufs)" LEAD_MS="$(cfg c.timing.leadMs)" TAIL_MS="$(cfg c.timing.tailMs)" FF_TARGET_S="$(cfg c.timing.fastForwardTargetS)"
export REPO_ROOT
LIMIT="$(cfg c.demoDailyLimit)"
PY="${KOKORO_PYTHON:-$HERE/.venv/bin/python}"
mkdir -p "$OUT_DIR/audio"

# MERGE_ONLY=1: re-voice and re-cut the last recording (out/screen.webm, out/timeline.json). No browser, no transactions.
if [ "${MERGE_ONLY:-}" = "1" ]; then
  [ -s "$OUT_DIR/screen.webm" ] && [ -s "$OUT_DIR/timeline.json" ] || { echo "No recording in $OUT_DIR; run without MERGE_ONLY first" >&2; exit 1; }
  "$PY" voice.py 2>&1 | grep -vE "Warning|warn\(|super\(\).__init__|WeightNorm" || true
  node merge.mjs
  ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT_FILE" | xargs printf "Wrote $OUT_FILE (%.1fs)\n"
  exit 0
fi

# Demo payees from .env (addresses only are printed): Self agent A (a verified human) and the Gate's PayTo (neither).
read -r PAYEE_VERIFIED PAYEE_UNVERIFIED < <(cd "$REPO_ROOT" && npx tsx -e '
  import "dotenv/config"; import { privateKeyToAccount } from "viem/accounts";
  const a = privateKeyToAccount(process.env.SELF_AGENT_PRIVATE_KEY as `0x${string}`).address;
  const p = process.env.SELLER_PAY_TO || privateKeyToAccount(process.env.SELLER_PRIVATE_KEY as `0x${string}`).address;
  console.log(a, p);')
export PAYEE_VERIFIED PAYEE_UNVERIFIED

free_port() { node -e 'const s=require("net").createServer().listen(0,()=>{console.log(s.address().port);s.close()})'; }
GATE_PORT_L="$(free_port)"; CONSOLE_PORT_L="$(free_port)"
export LOCAL_GATE="http://localhost:$GATE_PORT_L" CONSOLE_URL="http://127.0.0.1:$CONSOLE_PORT_L"
PIDS=()
cleanup() { for p in "${PIDS[@]:-}"; do [ -n "$p" ] && kill "$p" 2>/dev/null || true; done; }
trap cleanup EXIT
( cd "$REPO_ROOT" && PORT="$GATE_PORT_L" GATE_PORT="$GATE_PORT_L" PER_HUMAN_DAILY_CALLS="$LIMIT" exec npx tsx src/gate/server.ts ) > "$OUT_DIR/gate.log" 2>&1 & PIDS+=($!)
( cd "$REPO_ROOT" && CONSOLE_PORT="$CONSOLE_PORT_L" GATE_PUBLIC_URL="$LOCAL_GATE" exec npx tsx src/console/server.ts ) > "$OUT_DIR/console.log" 2>&1 & PIDS+=($!)
for u in "$LOCAL_GATE/api/meta" "$CONSOLE_URL/api/state" "$LIVE_URL/api/meta"; do
  for i in $(seq 1 60); do curl -fsS --max-time 30 "$u" >/dev/null 2>&1 && break; sleep 2; done
  curl -fsS --max-time 30 "$u" >/dev/null || { echo "Not reachable: $u" >&2; exit 1; }
done

echo "Narration: kokoro $(node -p "require('./voice.json').kokoro.voice")"
"$PY" voice.py 2>&1 | grep -vE "Warning|warn\(|super\(\).__init__|WeightNorm" || true
[ -s "$OUT_DIR/audio/durations.json" ] || { echo "Narration failed" >&2; exit 1; }

echo "Recording (live site $LIVE_URL, console $CONSOLE_URL, agent-side Gate $LOCAL_GATE with daily limit $LIMIT)"
node record.mjs
echo "Merging"
node merge.mjs
ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT_FILE" | xargs printf "Wrote $OUT_FILE (%.1fs)\n"
