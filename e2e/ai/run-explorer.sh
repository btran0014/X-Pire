#!/usr/bin/env bash
# Runs inside the emulator step of .github/workflows/ai-explore.yml.
# Claude explores the app through Maestro's MCP tools, then the flows it wrote are run once
# to see which pass and which reproduce a problem. Never fails the job: it's advisory.
set -uo pipefail

./e2e/prepare-emulator.sh
adb install -r "$APK"
mkdir -p e2e/ai-findings/flows

focus=""
if [ -n "${FOCUS:-}" ]; then
  focus="## Focus for this run"$'\n\n'"Spend most of your time on: ${FOCUS}"
fi
template="$(cat e2e/ai/explore.md)"
prompt="${template//'{{FOCUS}}'/$focus}"

claude -p "$prompt" \
  --mcp-config e2e/ai/mcp.json \
  --allowedTools "mcp__maestro__list_devices,mcp__maestro__inspect_screen,mcp__maestro__take_screenshot,mcp__maestro__run,mcp__maestro__cheat_sheet,Read,Glob,Grep,Write,Edit" \
  --disallowedTools "Bash,WebFetch,WebSearch,mcp__maestro__run_on_cloud,mcp__maestro__list_cloud_devices,mcp__maestro__get_cloud_run_status,mcp__maestro__describe_cloud_run" \
  --max-turns "${MAX_TURNS:-120}" \
  --output-format stream-json --verbose > e2e/ai-findings/transcript.jsonl 2> e2e/ai-findings/claude-stderr.log \
  || echo "::warning::Claude exploration ended early; see the transcript artifact."

if compgen -G "e2e/ai-findings/flows/*.yaml" > /dev/null; then
  maestro test e2e/ai-findings/flows --format junit --output e2e/ai-findings/flow-results.xml \
    --test-output-dir e2e/ai-findings/flow-run || true
fi
exit 0
