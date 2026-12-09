#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

echo "==> Unit tests"
npm run test

echo "==> Typecheck"
npm run typecheck

verify_build() {
  local label="$1"
  shift
  echo "==> Build ($label)"
  env -i HOME="$HOME" PATH="$PATH" USER="${USER:-}" \
    NODE_ENV=production \
  "$@" npm run build
}

echo "==> Clean .next"
rm -rf .next

verify_build "empty env"
verify_build "stub env" \
  NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co \
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=stub-publishable \
  NEXT_PUBLIC_APP_URL=http://localhost:3000 \
  OLLAMA_BASE_URL=https://ollama.com \
  OLLAMA_API_KEY=stub-key

echo "==> All verification passed"