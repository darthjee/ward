#!/usr/bin/env bash
#
# Tests of scripts/bump_version.sh.
# Meant to be SOURCED by ../release_test.sh.
#
# Reads SCRIPTS_DIR. Sets STATUS and OUTPUT. Uses helpers.sh.

bump() {
  set +e
  OUTPUT="$(cd "$WORK" && ./scripts/bump_version.sh "$@" 2>&1)"
  STATUS=$?
  set -e
}

test_bump_writes_every_version() {
  bump
  assert_status 0
  OUTPUT="$(cat "$WORK/README.md" "$WORK/backend/package.json" "$WORK/frontend/package.json")"
  assert_output "**Current Version:** [0.3.5](https://github.com/example/app/releases/tag/0.3.5)"
  assert_output "**Next Release:** [0.3.6](https://github.com/example/app/compare/0.3.5...main)"
  refute_output '"version": "0.3.4"'
}

test_bump_twice_changes_nothing_the_second_time() {
  local first
  bump 0.3.5
  first="$(git -C "$WORK" diff)"
  bump 0.3.5
  assert_status 0
  assert_equals "$first" "$(git -C "$WORK" diff)"
}

test_bump_checks_everything_before_writing() {
  printf '{}\n' > "$WORK/backend/package.json"
  git -C "$WORK" commit --quiet -am "broken"
  bump 0.3.5
  assert_status 1
  assert_equals "" "$(git -C "$WORK" status --porcelain)"

  bump 1.2
  assert_status 1
  assert_equals "" "$(git -C "$WORK" status --porcelain)"
}

# The real files of the repository must keep the lines the bump looks for.
test_bump_matches_the_repository_files() {
  local file
  for file in README.md backend/package.json frontend/package.json; do
    cp "$SCRIPTS_DIR/../$file" "$WORK/$file"
  done

  bump 99.0.0
  assert_status 0
  OUTPUT="$(cat "$WORK/README.md" "$WORK/backend/package.json" "$WORK/frontend/package.json")"
  assert_output "releases/tag/99.0.0)"
  assert_output "compare/99.0.0...main)"
  assert_equals "2" "$(grep -h '"version": "99.0.0"' "$WORK/backend/package.json" \
    "$WORK/frontend/package.json" | wc -l | tr -d ' ')"
}
