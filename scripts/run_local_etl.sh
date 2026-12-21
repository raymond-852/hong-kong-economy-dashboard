#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

PUSH=false
if [[ "${1:-}" == "--push" ]]; then
  PUSH=true
fi

if [[ "$PUSH" == true ]]; then
  git pull --rebase --autostash origin main || true
fi

python3 etl/run_etl.py --mode local

if [[ "$PUSH" == true ]]; then
  git add public/data/ data/local_drop/
  if git diff --cached --quiet; then
    echo "No new data changes to commit."
  else
    git commit -m "chore(data): local ETL refresh ($(date -u '+%Y-%m-%d'))"
    git push origin main
  fi
fi
