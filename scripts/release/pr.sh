#!/usr/bin/env bash
#
# Opening and polling the release PR of scripts/release.sh. Meant to be
# SOURCED.
#
# Reads ROOT, PROJECT_VERSION (args.sh), RELEASE_BRANCH (branch.sh) and the
# CHECKS_* globals. Sets PR_URL, PR_HEAD and PR_MERGED. Uses fail
# (preflight.sh) and stop and classify_checks (checks.sh).
# shellcheck disable=SC2034

# Seconds between two queries, and the longest a wait may take. Overridable so
# the tests do not sleep.
POLL_INTERVAL="${RELEASE_POLL_INTERVAL:-30}"
POLL_TIMEOUT="${RELEASE_POLL_TIMEOUT:-1800}"

# Head commit seen green, empty when the PR was merged by someone else
PR_HEAD=""
# "true" when the PR is already merged
PR_MERGED="false"

# Opens the PR of the release branch into main and sets PR_URL.
open_release_pr() {
  local output

  output="$(
    cd "$ROOT" &&
      gh pr create --base main --head "$RELEASE_BRANCH" \
        --title "Release $PROJECT_VERSION" \
        --body "- project $PROJECT_VERSION"
  )" || fail "Could not open the PR of $RELEASE_BRANCH."

  PR_URL="$(printf '%s\n' "$output" | tail -n 1)"
  [[ -n "$PR_URL" ]] || fail "gh did not print the URL of the new PR."

  printf 'Opened %s\n' "$PR_URL"
}

# Prints "<state><tab><mergeable><tab><mergeStateStatus><tab><head>" of the
# PR, then one line per check as classify_checks reads them.
query_release_pr() {
  (
    cd "$ROOT" &&
      gh pr view "$PR_URL" \
        --json state,mergeable,mergeStateStatus,statusCheckRollup,headRefOid \
        --jq '([.state, .mergeable, .mergeStateStatus, .headRefOid] | @tsv),
          (.statusCheckRollup[]? |
            if .__typename == "StatusContext"
            then [.context, "status", .state, ""]
            else [.name, "run", .status, (.conclusion // "")]
            end | @tsv)'
  )
}

# Polls the PR at PR_URL until it is green (sets PR_HEAD) or already merged
# (sets PR_MERGED). Stops the script on anything that cannot become green.
poll_release_pr() {
  local output header checks state mergeable merge_state head
  local tab=$'\t' newline=$'\n'
  local deadline=$((SECONDS + POLL_TIMEOUT))
  local last="no successful gh query"

  PR_HEAD=""
  PR_MERGED="false"

  printf 'Waiting for the checks of %s\n' "$PR_URL"

  while true; do
    # A failed query is retried, and never read as green.
    if output="$(query_release_pr)" && [[ -n "$output" ]]; then
      header="${output%%"$newline"*}"
      checks=""
      if [[ "$output" == *"$newline"* ]]; then
        checks="${output#*"$newline"}"
      fi

      IFS="$tab" read -r state mergeable merge_state head <<<"$header"

      case "$state" in
        MERGED)
          PR_MERGED="true"
          echo "The PR is already merged."
          return 0
          ;;
        CLOSED) stop 5 "The PR was closed without being merged." ;;
      esac

      if [[ "$mergeable" == "CONFLICTING" || "$merge_state" == "DIRTY" ]]; then
        stop 4 "The PR has merge conflicts."
      fi

      classify_checks "$checks"

      if [[ "$CHECKS_RESULT" == "red" ]]; then
        stop 3 "Failing checks: $CHECKS_FAILED"
      fi

      if [[ "$CHECKS_RESULT" == "green" ]]; then
        case "$merge_state" in
          CLEAN | UNSTABLE | HAS_HOOKS)
            if [[ "$mergeable" == "MERGEABLE" ]]; then
              PR_HEAD="$head"
              echo "The PR is green."
              return 0
            fi
            ;;
          UNKNOWN) ;;
          *)
            if [[ "$mergeable" != "UNKNOWN" ]]; then
              stop 5 "The PR cannot be merged: mergeStateStatus is $merge_state."
            fi
            ;;
        esac
      fi

      last="mergeable $mergeable, mergeStateStatus $merge_state, pending: ${CHECKS_PENDING:-none}"
    fi

    if [[ $SECONDS -ge $deadline ]]; then
      stop 5 "Timed out waiting for the PR. Last seen: $last"
    fi
    sleep "$POLL_INTERVAL"
  done
}
