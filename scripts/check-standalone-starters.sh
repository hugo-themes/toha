#!/bin/sh
set -eu

if [ "$#" -ne 1 ]; then
  printf 'Usage: %s <v4-tag-or-full-commit>\n' "$0" >&2
  exit 2
fi

generator=$(CDPATH='' cd "$(dirname "$0")" && pwd)/create-toha-site.mjs
scratch=$(mktemp -d "${TMPDIR:-/tmp}/toha-starters.XXXXXXXX")
trap 'rm -rf "$scratch"' EXIT
export GOWORK=off
theme=github.com/hugo-toha/toha/v4

for layout in portfolio blog docs; do
  target="$scratch/$layout"
  node "$generator" "$layout" "$target" "$1" "example.org/$layout"
  (
    cd "$target"
    test -s go.sum
    expected=$(go list -m -f '{{.Version}}' "$theme@$1")
    test "$(go list -m -f '{{.Version}}' "$theme")" = "$expected"
    if grep -Eq '^replace([[:space:]]|$)' go.mod; then
      printf '%s: unexpected Go module replacement\n' "$layout" >&2
      exit 1
    fi
    hugo mod npm pack
    npm install --no-audit --no-fund
    hugo --gc --minify
    case "$layout" in
      portfolio)
        grep -q 'portfolio-modern\.' public/index.html
        grep -q 'Alex Morgan' public/index.html
        ;;
      blog)
        grep -q 'modern\.' public/index.html
        grep -q 'Welcome to my blog' public/index.html
        grep -q 'This is my first post' public/posts/welcome/index.html
        ;;
      docs)
        grep -q 'modern\.' public/index.html
        grep -q 'Follow these steps to get started' public/docs/first-steps/index.html
        ;;
    esac
    printf '%s: standalone build passed\n' "$layout"
  )
done
