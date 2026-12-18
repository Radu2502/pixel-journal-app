#!/usr/bin/env bash
# The browser suite, with its output kept.
#
# Twice now the browser suite has failed once and passed on every rerun — 23 August and
# 24 August — and BOTH times the name of the failing test was lost. Not because nobody
# looked: because the command that was run piped the output through `grep` for the
# summary line, and the `FAIL` line went with the rest. The second loss had the same
# cause as the first, which makes it the command's fault and not memory's.
#
# So the output is written whole, every run, before anything is filtered. An
# intermittent failure is only worth anything if the third sighting arrives with a name.
#
# Usage: scripts/test-browser.sh [extra vitest args]

set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT" || exit 1

LOGS="$ROOT/.test-logs"
mkdir -p "$LOGS"

STAMP=$(date +%Y-%m-%dT%H-%M-%S)
LOG="$LOGS/browser-$STAMP.txt"

npm run test:browser --silent -- "$@" > "$LOG" 2>&1
STATUS=$?

# Only the last thirty runs are kept: enough to look back over a session, and it is a
# directory nobody prunes by hand.
ls -1t "$LOGS"/browser-*.txt 2>/dev/null | tail -n +31 | while read -r old; do rm -f "$old"; done

grep -E '^ *(Test Files|Tests) ' "$LOG" | tail -2

if [ "$STATUS" -ne 0 ]; then
  echo
  echo "PICAT. Numele testelor, capturate — ieșirea întreagă în $LOG"
  echo
  grep -E '^ *(FAIL|×)|AssertionError' "$LOG" | head -40
  echo
  echo "Dacă rerularea trece, ASTA e picarea intermitentă și acum are nume."
  echo "Fișierul de mai sus e martorul; nu-l șterge înainte să fie citit."
fi

exit "$STATUS"
