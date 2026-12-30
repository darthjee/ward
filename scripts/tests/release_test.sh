#!/usr/bin/env bash
#
# Tests of scripts/release.sh and scripts/bump_version.sh. Run with:
#
#   docker-compose run --rm scripts_tests
#
# Every test works on a temporary repository whose "origin" is a local bare
# repository, with gh replaced by a stub: nothing reaches GitHub.

set -uo pipefail

SCRIPTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TAB=$'\t'
PR_LINK="https://github.com/example/app/pull/1"

# shellcheck source-path=SCRIPTDIR source=release/fixtures.sh
source "$SCRIPTS_DIR/tests/release/fixtures.sh"
# shellcheck source-path=SCRIPTDIR source=release/helpers.sh
source "$SCRIPTS_DIR/tests/release/helpers.sh"
# shellcheck source-path=SCRIPTDIR source=release/cli_test.sh
source "$SCRIPTS_DIR/tests/release/cli_test.sh"
# shellcheck source-path=SCRIPTDIR source=release/checks_test.sh
source "$SCRIPTS_DIR/tests/release/checks_test.sh"
# shellcheck source-path=SCRIPTDIR source=release/pr_test.sh
source "$SCRIPTS_DIR/tests/release/pr_test.sh"
# shellcheck source-path=SCRIPTDIR source=release/tags_test.sh
source "$SCRIPTS_DIR/tests/release/tags_test.sh"
# shellcheck source-path=SCRIPTDIR source=release/bump_test.sh
source "$SCRIPTS_DIR/tests/release/bump_test.sh"

# ── Runner ────────────────────────────────────────────────────────────────────

passed=0
failed=0

for name in $(declare -F | awk '$3 ~ /^test_/ { print $3 }'); do
  # Not in a condition, so "set -e" stays effective inside the subshell.
  (
    set -e
    setup
    "$name"
  )
  status=$?

  if [[ $status -eq 0 ]]; then
    passed=$((passed + 1))
    echo "ok   $name"
  else
    failed=$((failed + 1))
    echo "FAIL $name"
  fi
done

echo "$passed passed, $failed failed"
[[ $failed -eq 0 ]]
