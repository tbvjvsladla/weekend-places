#!/usr/bin/env bash
set -euo pipefail

worker_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
worker_sandbox="workspace-write"
if [[ "${1:-}" == "--read-only" ]]; then
    worker_sandbox="read-only"
    shift
fi

exec codex exec -C "$worker_root" -s "$worker_sandbox" \
    -m gpt-6.1-terra -c 'model_reasoning_effort="medium"' "$@"
