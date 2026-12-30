#!/usr/bin/env bash
#
# Runner helpers and assertions of the release tests.
# Meant to be SOURCED by ../release_test.sh.
#
# Reads SCRIPTS_DIR and the globals of setup (fixtures.sh). Sets STATUS and
# OUTPUT.

# Runs release.sh with INPUT as stdin (no input when unset). Sets STATUS and
# OUTPUT.
run_release() {
  if [[ -n "${INPUT+set}" ]]; then
    printf '%b' "$INPUT" > "$TMP/input"
  else
    : > "$TMP/input"
  fi

  set +e
  OUTPUT="$(cd "$WORK" && PATH="$BIN:$PATH" ./scripts/release.sh "$@" 2>&1 < "$TMP/input")"
  STATUS=$?
  set -e
}

die() {
  printf '  %s\n' "$1"
  printf '  exit status: %s\n  output:\n%s\n' "${STATUS:-none}" "${OUTPUT:-}"
  exit 1
}

assert_status() {
  [[ "$STATUS" == "$1" ]] || die "expected exit status $1"
}

assert_output() {
  [[ "$OUTPUT" == *"$1"* ]] || die "expected the output to contain: $1"
}

refute_output() {
  [[ "$OUTPUT" != *"$1"* ]] || die "expected the output not to contain: $1"
}

assert_equals() {
  [[ "$1" == "$2" ]] || die "expected '$1', got '$2'"
}

gh_calls() {
  cat "$GH_STATE/calls" 2>/dev/null || true
}

assert_called() {
  [[ "$(gh_calls)" == *"$1"* ]] || die "expected gh to be called with: $1"
}

refute_called() {
  [[ "$(gh_calls)" != *"$1"* ]] || die "expected gh not to be called with: $1"
}

origin_ref() {
  git -C "$ORIGIN" rev-parse --quiet --verify "$1" || true
}

# Nothing was created locally or on origin, and HEAD is still on main.
assert_untouched() {
  assert_equals "main" "$(git -C "$WORK" symbolic-ref --short HEAD)"
  assert_equals "" "$(git -C "$WORK" branch --list 'release/*')"
  assert_equals "" "$(gh_calls)"
}

assert_not_tagged() {
  assert_equals "" "$(origin_ref refs/tags/0.3.5)"
}

# Commits a README change on main and pushes it.
edit_readme() {
  sed "$1" "$WORK/README.md" > "$TMP/readme"
  cat "$TMP/readme" > "$WORK/README.md"
  git -C "$WORK" commit --quiet -am "readme"
  git -C "$WORK" push --quiet origin main
}

# Runs classify_checks over the given lines and prints its result.
classify() {
  (
    source "$SCRIPTS_DIR/release/checks.sh"
    classify_checks "$(printf '%s\n' "$@")"
    echo "$CHECKS_RESULT"
  )
}
