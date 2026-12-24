#!/usr/bin/env bash
# Static checks for the site. CI runs this before every deploy, and it runs
# the same way locally:  bash scripts/check.sh
set -euo pipefail
cd "$(dirname "$0")/.."
fail=0

# The pages are every .html file outside scripts/ and tests/. What gets published is
# the copy step in .github/workflows/pages.yml, the one list of site files.
pages=$(find . -name '*.html' -not -path './scripts/*' -not -path './tests/*' -not -path './.git/*' -not -path './_site/*' \
  | sed 's|^\./||' | sort)
published=$(grep -E '^ +cp -r .* _site/$' .github/workflows/pages.yml | sed -E 's/^ +cp -r //; s| _site/$||')
[ -n "$published" ] || { echo "no copy step found in .github/workflows/pages.yml"; fail=1; }

# 0. Everything the deploy copies exists, and every page is in the copy.
for item in $published; do
  [ -e "$item" ] || { echo "pages.yml copies $item, which does not exist"; fail=1; }
done
for page in $pages; do
  case " $published " in
    *" ${page%%/*} "*) ;;
    *) echo "$page is not published, add it (or its folder) to the copy step in pages.yml"; fail=1 ;;
  esac
done

# 1. Every local file a page references exists. Paths are relative to the
#    page, a path starting with / is relative to the site root (404.html),
#    a link ending in / points at that folder's index.html, and what comes
#    after a # is a place inside the page.
for page in $pages; do
  dir=$(dirname "$page")
  refs=$(grep -oE '(src|srcset|href)="[^"]*"' "$page" \
    | sed -E 's/^[a-z]+="([^" ]*).*"$/\1/' \
    | grep -vE '^(https?:|mailto:|#)' \
    | sed 's/#.*//' \
    | sort -u)
  for ref in $refs; do
    case "$ref" in
      /*) target=".$ref" ;;
      *) target="$dir/$ref" ;;
    esac
    case "$ref" in */) target="${target}index.html" ;; esac
    [ -f "$target" ] || { echo "missing file referenced by $page: $ref"; fail=1; }
  done
done

# Every address in the sitemap is a page that exists.
for loc in $(grep -oE '<loc>[^<]+</loc>' sitemap.xml | sed -E 's|<loc>https?://[^/]+/?||; s|</loc>||'); do
  [ -f "${loc}index.html" ] || [ -f "$loc" ] || { echo "sitemap.xml lists a missing page: /$loc"; fail=1; }
done

# 2. Every url() in the stylesheets points at a file that exists.
for css in assets/css/*.css; do
  dir=$(dirname "$css")
  for ref in $(grep -oE "url\(['\"]?[^)'\"]+" "$css" | sed -E "s/url\(['\"]?//" | sort -u); do
    case "$ref" in http:* | https:* | data:*) continue ;; esac
    [ -f "$dir/$ref" ] || { echo "missing file referenced by $css: $ref"; fail=1; }
  done
done

# Every module a script imports exists.
for js in assets/js/*.js; do
  for ref in $(grep -oE "from '\./[^']+'" "$js" | sed -E "s/from '\.\/|'//g" | sort -u); do
    [ -f "assets/js/$ref" ] || { echo "missing module imported by $js: $ref"; fail=1; }
  done
done

# 3. Nothing loads from a third-party origin: fonts are vendored and there is
#    no CDN. External <a href> links are navigation, so they are allowed.
for page in $pages; do
  if grep -nE '(src|srcset)="https?://' "$page"; then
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

# 4. Markup conventions: no inline styles, no placeholder links, and every
#    page carries the Content Security Policy that enforces rule 3 in the
#    browser.
for page in $pages; do
  if ! grep -q 'http-equiv="Content-Security-Policy"' "$page"; then
    echo "no Content-Security-Policy meta in $page (copy it from index.html)"; fail=1
  fi
  if grep -n 'style="' "$page"; then
    echo "inline style in $page (add a class in components.css instead)"; fail=1
  fi
  if grep -nE 'example\.com|href="#"' "$page"; then
    echo "placeholder link in $page"; fail=1
  fi
done

if [ "$fail" -eq 0 ]; then
  echo "all checks passed ($(echo $pages | wc -w) pages)"
fi
exit "$fail"
