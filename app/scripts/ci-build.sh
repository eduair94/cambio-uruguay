#!/usr/bin/env bash
#
# `nuxt build` on a GitHub runner: in three processes (modules/parallel-build.ts), with its time and
# its memory peak left in the log and in the run summary.
#
#   bash scripts/ci-build.sh        (from app/)
#
# The site grows a page at a time and so does the build. When it passes BUDGET_SECONDS the run gets a
# warning, with the build still good: docs/app/BUILD_MEMORY.md says where the time goes and what to
# look at first. The budget covers the slowest CPU GitHub hands out, on which the same commit takes
# half as long again as on the fastest one.
set -uo pipefail

BUDGET_SECONDS="${BUDGET_SECONDS:-420}"
samples="$(mktemp)"

# What the three processes use together, which `time -v` cannot tell: it reports the largest one.
(
  while sleep 2; do
    free -m | awk '/^Mem:/ {used = $2 - $7} /^Swap:/ {print used, $3}'
  done >"$samples"
) &
sampler=$!

started="$SECONDS"
status=0
# Nitro runs in this process, after the other two are gone.
NUXT_PARALLEL_BUILD=1 node --max-old-space-size=9216 --max-semi-space-size=128 \
  node_modules/nuxt/bin/nuxt.mjs build || status=$?
elapsed=$((SECONDS - started))

kill "$sampler" 2>/dev/null
wait "$sampler" 2>/dev/null
peak="$(sort -n "$samples" | tail -n 1)"
swap="$(sort -n -k 2 "$samples" | tail -n 1)"
total="$(free -m | awk '/^Mem:/ {print $2}')"
rm -f "$samples"

line="nuxt build: ${elapsed} s, pico de memoria ${peak%% *} de ${total} MB, swap ${swap##* } MB, salida $status"
echo "$line"
[ -n "${GITHUB_STEP_SUMMARY:-}" ] && echo "$line" >>"$GITHUB_STEP_SUMMARY"
if [ "$status" -eq 0 ] && [ "$elapsed" -gt "$BUDGET_SECONDS" ]; then
  echo "::warning::El build tardó ${elapsed} s y su presupuesto es de ${BUDGET_SECONDS} s. Ver docs/app/BUILD_MEMORY.md."
fi
exit "$status"
