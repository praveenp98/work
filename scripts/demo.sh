#!/usr/bin/env bash
# Made-up demo workspace for filming (Oakline Kitchen, fixtures/ data). Runs the dev server on the in-memory store:
# Supabase, DataDoe, payments and texting are blanked for this process only, and Amazon writes are off.
# Then open http://localhost:3100/api/dev/demo : it creates the workspace and opens its dashboard.
set -euo pipefail
cd "$(dirname "$0")/.."
export ROCCO_DEMO=1 ROCCO_WRITES_OFF=1
export SUPABASE_URL= NEXT_PUBLIC_SUPABASE_URL= SUPABASE_PROJECT_URL=
export SUPABASE_SERVICE_ROLE_KEY= SUPABASE_SECRET_KEY= SUPABASE_SERVICE_KEY= SUPABASE_KEY=
export DATADOE_API_KEY= DODO_API_KEY= LOOPMESSAGE_API_KEY= POSTHOG_KEY= NEXT_PUBLIC_POSTHOG_KEY=
echo "Demo: open http://localhost:3100/api/dev/demo"
exec npx next dev -p 3100
