#!/usr/bin/env bash
#
# Fixtures of the release tests: gh stub, sample project and setup.
# Meant to be SOURCED by ../release_test.sh.
#
# Reads SCRIPTS_DIR. setup sets TMP, BIN, WORK and ORIGIN.

write_gh_stub() {
  cat > "$BIN/gh" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail

# The login check of the preflight is not recorded in the calls.
if [[ "$1 $2" == "auth status" ]]; then
  [[ ! -f "$GH_STATE/auth_failure" ]] || exit 1
  exit 0
fi

echo "$*" >> "$GH_STATE/calls"

if [[ "$1" == "api" ]]; then
  [[ ! -f "$GH_STATE/api_failure" ]] || exit 1
  case "$*" in
    *check-runs*) cat "$GH_STATE/check_runs" ;;
    *) cat "$GH_STATE/statuses" ;;
  esac
  exit 0
fi

case "$1 $2" in
  "pr create")
    while [[ $# -gt 0 ]]; do
      if [[ "$1" == "--head" ]]; then
        echo "$2" > "$GH_STATE/branch"
      fi
      shift
    done
    echo "https://github.com/example/app/pull/1"
    ;;
  "pr view")
    if [[ "$*" == *mergeCommit* ]]; then
      cat "$GH_STATE/merge_commit"
      exit 0
    fi
    if [[ -f "$GH_STATE/view_failures" ]]; then
      left="$(cat "$GH_STATE/view_failures")"
      if [[ "$left" == "always" ]]; then
        exit 1
      fi
      if [[ "$left" -gt 0 ]]; then
        echo $((left - 1)) > "$GH_STATE/view_failures"
        exit 1
      fi
    fi
    head="$(git -C "$GH_ORIGIN" rev-parse "$(cat "$GH_STATE/branch")")"
    sed "s/@HEAD@/$head/" "$GH_STATE/pr_view"
    ;;
  "pr merge")
    tree="$(git -C "$GH_ORIGIN" rev-parse "$(cat "$GH_STATE/branch")^{tree}")"
    sha="$(git -C "$GH_ORIGIN" commit-tree "$tree" -p main -m "squash")"
    git -C "$GH_ORIGIN" update-ref refs/heads/main "$sha"
    echo "$sha" > "$GH_STATE/merge_commit"
    if [[ -f "$GH_STATE/after_merge" ]]; then
      bash "$GH_STATE/after_merge"
    fi
    ;;
  *) exit 1 ;;
esac
STUB
  chmod +x "$BIN/gh"
}

write_project() {
  mkdir -p "$WORK/backend" "$WORK/frontend" "$WORK/scripts"

  cat > "$WORK/README.md" <<'README'
# App

**Current Version:** [0.3.4](https://github.com/example/app/releases/tag/0.3.4)

**Next Release:** [0.3.5](https://github.com/example/app/compare/0.3.4...main)
README
  printf '{\n  "name": "backend",\n  "version": "0.3.4"\n}\n' > "$WORK/backend/package.json"
  printf '{\n  "name": "frontend",\n  "version": "0.3.4"\n}\n' > "$WORK/frontend/package.json"

  cp "$SCRIPTS_DIR/release.sh" "$SCRIPTS_DIR/bump_version.sh" "$WORK/scripts/"
  cp -R "$SCRIPTS_DIR/release" "$WORK/scripts/release"
  chmod +x "$WORK/scripts/release.sh" "$WORK/scripts/bump_version.sh"
}

# Sets the answer of the PR query: <state> <mergeable> <mergeStateStatus>,
# then one check line per remaining argument.
pr_view() {
  local state="$1" mergeable="$2" merge_state="$3"
  shift 3

  {
    printf '%s\t%s\t%s\t@HEAD@\n' "$state" "$mergeable" "$merge_state"
    [[ $# -eq 0 ]] || printf '%s\n' "$@"
  } > "$GH_STATE/pr_view"
}

check_run() {
  printf '%s\trun\t%s\t%s' "$1" "$2" "$3"
}

commit_status() {
  printf '%s\tstatus\t%s\t' "$1" "$2"
}

setup() {
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT

  BIN="$TMP/bin"
  WORK="$TMP/work"
  ORIGIN="$TMP/origin.git"
  export GH_STATE="$TMP/gh" GH_ORIGIN="$ORIGIN"
  export HOME="$TMP/home" GIT_CONFIG_NOSYSTEM=1
  export RELEASE_POLL_INTERVAL=0 RELEASE_POLL_TIMEOUT=2
  unset INPUT

  mkdir -p "$BIN" "$WORK" "$GH_STATE" "$HOME"
  git config --global user.name "Test"
  git config --global user.email "test@example.com"

  write_gh_stub
  write_project

  git init --quiet --bare "$ORIGIN"
  git -C "$ORIGIN" symbolic-ref HEAD refs/heads/main
  git init --quiet "$WORK"
  git -C "$WORK" symbolic-ref HEAD refs/heads/main
  git -C "$WORK" add -A
  git -C "$WORK" commit --quiet -m "initial"
  git -C "$WORK" remote add origin "$ORIGIN"
  git -C "$WORK" push --quiet -u origin main
  git -C "$WORK" tag 0.3.4
  git -C "$WORK" push --quiet origin refs/tags/0.3.4

  pr_view OPEN MERGEABLE CLEAN "$(check_run test COMPLETED SUCCESS)"
  printf '%s\n' "$(check_run test COMPLETED SUCCESS)" > "$GH_STATE/check_runs"
  printf '%s\n' "$(commit_status ci/build SUCCESS)" > "$GH_STATE/statuses"
}
