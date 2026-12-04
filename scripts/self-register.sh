#!/usr/bin/env bash
# Registers one Darban agent with Self Agent ID on Celo mainnet and stores its key in .env.
# Usage: scripts/self-register.sh A   (then again with B for the second agent of the same person)
set -euo pipefail
LABEL="${1:?pass A or B}"
VAR=$([ "$LABEL" = "A" ] && echo SELF_AGENT_PRIVATE_KEY || echo SELF_AGENT_B_PRIVATE_KEY)
OWNER=$(npx tsx -e 'import "dotenv/config"; import {privateKeyToAccount} from "viem/accounts"; console.log(privateKeyToAccount(process.env.OWNER_PRIVATE_KEY as `0x${string}`).address)')
NET=$(grep -E '^SELF_NETWORK=' .env | cut -d= -f2)
mkdir -p .self && chmod 700 .self
S=".self/session-$LABEL.json"
CLI="npx -p @selfxyz/agent-sdk self-agent"
$CLI register init --mode linked --human-address "$OWNER" --network "${NET:-mainnet}" --minimum-age 18 --out "$S"
echo; echo ">>> Open this link on your computer and scan the QR with the Self app:"
$CLI register open --session "$S"
$CLI register wait --session "$S" --timeout-seconds 1800
$CLI register export --session "$S" --unsafe --out-key ".self/agent-$LABEL.key" >/dev/null
KEY=$(tr -d '[:space:]' < ".self/agent-$LABEL.key")
if grep -qE "^$VAR=" .env; then sed -i '' "s|^$VAR=.*|$VAR=$KEY|" .env; else echo "$VAR=$KEY" >> .env; fi
echo "Stored agent $LABEL key in .env ($VAR). Agent details:"; $CLI register status --session "$S" | grep -E 'agentId|agentAddress|stage' || true
