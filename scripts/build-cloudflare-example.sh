#!/bin/sh
set -eu

case "${1:-}" in
  blog|docs) site=$1 ;;
  *) printf 'Usage: %s {blog|docs}\n' "$0" >&2; exit 2 ;;
esac

# Workers Builds supplies the branch, but not the preview origin. Keep
# preview links and aliases on the host serving them, not the public demo.
if [ "${WORKERS_CI:-}" = 1 ] && [ "${WORKERS_CI_BRANCH:?Workers Builds must supply the branch}" != main ]; then
  export HUGO_BASEURL=/
fi

exec mise run "build-$site"
