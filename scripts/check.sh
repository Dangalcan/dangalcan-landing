#!/usr/bin/env bash
# Static checks for the site. CI runs this before every deploy, and it runs
# the same way locally:  bash scripts/check.sh
set -euo pipefail
cd "$(dirname "$0")/.."
fail=0

# The published pages. Keep in sync with the copy step in .github/workflows/pages.yml.
pages="index.html privacy/index.html"

# 1. Every local file a page references exists. Paths are relative to the
#    page, and a link ending in / points at that folder's index.html.
for page in $pages; do
  dir=$(dirname "$page")
  refs=$(grep -oE '(src|href)="[^"]*"' "$page" \
    | sed -E 's/^[a-z]+="(.*)"$/\1/' \
    | grep -vE '^(https?:|mailto:|#)' \
    | sort -u)
  for ref in $refs; do
    target="$dir/$ref"
    case "$ref" in */) target="${target}index.html" ;; esac
    [ -f "$target" ] || { echo "missing file referenced by $page: $ref"; fail=1; }
  done
done

# 2. Every url() in the stylesheets points at a file that exists.
for css in assets/css/*.css; do
  dir=$(dirname "$css")
  for ref in $(grep -oE "url\(['\"]?[^)'\"]+" "$css" | sed -E "s/url\(['\"]?//" | sort -u); do
    case "$ref" in http:* | https:* | data:*) continue ;; esac
    [ -f "$dir/$ref" ] || { echo "missing file referenced by $css: $ref"; fail=1; }
  done
done

# 3. Nothing loads from a third-party origin: fonts are vendored and there is
#    no CDN. External <a href> links are navigation, so they are allowed.
for page in $pages; do
  if grep -nE 'src="https?://' "$page"; then
    echo "external src in $page"; fail=1
  fi
  # The canonical URL is the site's own address, not a resource it loads.
  if grep -nE '<link[^>]+href="https?://' "$page" | grep -v 'rel="canonical"'; then
    echo "external <link> in $page"; fail=1
  fi
done
if grep -nE "url\(['\"]?https?://|@import" assets/css/*.css; then
  echo "external url() or @import in the stylesheets"; fail=1
fi

# 4. Markup conventions: no inline styles and no placeholder links.
for page in $pages; do
  if grep -n 'style="' "$page"; then
    echo "inline style in $page (add a class in components.css instead)"; fail=1
  fi
  if grep -nE 'example\.com|href="#"' "$page"; then
    echo "placeholder link in $page"; fail=1
  fi
done

if [ "$fail" -eq 0 ]; then
  echo "all checks passed"
fi
exit "$fail"
