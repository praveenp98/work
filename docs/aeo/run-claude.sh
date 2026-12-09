#!/bin/bash
# AEO baseline rerun (openaeo method): ask Claude (with web search) each discovery prompt from an empty folder, so no
# CLAUDE.md or memory leaks in. Output: docs/aeo/<date>/<id>.md. Then: grep -ci rocco docs/aeo/<date>/*.md
HERE="$(cd "$(dirname "$0")" && pwd)"; OUT="$HERE/$(date +%F)"; mkdir -p "$OUT"
while IFS='|' read -r id type q; do
  d=$(mktemp -d)
  (cd "$d" && timeout 300 claude -p "$q Answer as you would for a buyer, name specific products, and include links to sources you used." --allowedTools WebSearch,WebFetch > "$OUT/$id.md" 2>&1)
done < "$HERE/prompts.txt"
echo "done: $OUT"
