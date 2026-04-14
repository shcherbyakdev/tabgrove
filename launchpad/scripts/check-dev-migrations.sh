#!/usr/bin/env bash
# Guard: fail the build if a production-intended deploy is running while any
# file under supabase/dev-migrations/ exists. Those files (e.g., the tier
# mock RPC) must never ship to a hosted Supabase project.
#
# Usage — call from CI before `supabase db push`:
#   bash scripts/check-dev-migrations.sh
#
# Treats these env vars as "production context" indicators:
#   - CI=true AND SUPABASE_PROJECT_ID set
#   - DEPLOY_ENV=production
#   - NODE_ENV=production (fallback)

set -euo pipefail

is_production_context() {
  if [[ "${DEPLOY_ENV:-}" == "production" ]]; then return 0; fi
  if [[ "${NODE_ENV:-}" == "production" ]]; then return 0; fi
  if [[ "${CI:-}" == "true" && -n "${SUPABASE_PROJECT_ID:-}" ]]; then return 0; fi
  return 1
}

DEV_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/supabase/dev-migrations"

if [[ ! -d "$DEV_DIR" ]]; then
  echo "✓ No dev-migrations directory — safe to deploy."
  exit 0
fi

dev_files=$(find "$DEV_DIR" -type f -name "*.sql" 2>/dev/null || true)

if [[ -z "$dev_files" ]]; then
  echo "✓ dev-migrations/ is empty — safe to deploy."
  exit 0
fi

if is_production_context; then
  echo "✗ FAIL: production deploy detected but dev-migrations/*.sql files are present:"
  echo "$dev_files"
  echo ""
  echo "These files (e.g., the tier mock RPC) must not ship to production."
  echo "Either remove them, move them elsewhere, or unset production env vars."
  exit 1
fi

echo "✓ dev-migrations/ present but not in production context — skipping (local dev)."
