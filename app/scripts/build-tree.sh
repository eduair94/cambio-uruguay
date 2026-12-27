#!/usr/bin/env bash
#
# One hash of the part of app/ that a build compiles and that cannot be published without one:
# every file of the commit except the content (`scripts/content-paths.txt`). While it does not
# change, `scripts/publish-content.mjs` can bring the live app up to date by itself, so a new guide
# or a corrected figure does not pay for a `nuxt build`. docs/app/CONTENIDO_SIN_BUILD.md.
#
#   bash app/scripts/build-tree.sh <repository>
#
# deploy.sh (on the server) and the `build-app` job of deploy.yml (on the runner) both call it, so
# the two fingerprints are the same recipe. It reads the COMMIT, never the working tree. Anything
# it cannot read is an error and prints nothing: the caller then builds.
set -euo pipefail
export LC_ALL=C

repo="${1:?usage: build-tree.sh <repository>}"
list="$(git -C "$repo" show 'HEAD:app/scripts/content-paths.txt')"
[ -n "$list" ]
tree="$(git -C "$repo" -c core.quotePath=false ls-tree -r HEAD:app)"
[ -n "$tree" ]

# `<mode> <type> <hash>\t<path>`. A line ending in `/` is a whole folder, any other one is a file.
kept="$(
  printf '%s\n' "$tree" | CONTENT_PATHS="$list" awk -F '\t' '
    BEGIN {
      n = split(ENVIRON["CONTENT_PATHS"], paths, "\n")
      for (i = 1; i <= n; i++) {
        if (paths[i] == "") continue
        if (paths[i] ~ /\/$/) folders[paths[i]] = 1
        else files[paths[i]] = 1
      }
    }
    {
      if ($2 in files) next
      for (folder in folders) if (index($2, folder) == 1) next
      print
    }'
)"
[ -n "$kept" ]
printf '%s\n' "$kept" | sha256sum | cut -d' ' -f1
