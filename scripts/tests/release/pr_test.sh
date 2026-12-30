#!/usr/bin/env bash
#
# Tests of the PR, the wait for CI and the confirmations.
# Meant to be SOURCED by ../release_test.sh.
#
# Reads PR_LINK. Uses fixtures.sh and helpers.sh.

test_red_pr_exits_3() {
  pr_view OPEN MERGEABLE UNSTABLE "$(check_run test COMPLETED FAILURE)"
  run_release --project --yes
  assert_status 3
  assert_output "$PR_LINK"
  refute_called "pr merge"
}

test_conflicting_pr_exits_4() {
  pr_view OPEN CONFLICTING DIRTY
  run_release --project --yes
  assert_status 4
  refute_called "pr merge"
}

test_closed_pr_exits_5() {
  pr_view CLOSED MERGEABLE CLEAN
  run_release --project --yes
  assert_status 5
  refute_called "pr merge"
}

test_blocked_pr_exits_5() {
  pr_view OPEN MERGEABLE BLOCKED "$(check_run test COMPLETED SUCCESS)"
  run_release --project --yes
  assert_status 5
  refute_called "pr merge"
}

test_failed_query_is_never_green() {
  echo always > "$GH_STATE/view_failures"
  run_release --project --yes
  assert_status 5
  assert_output "Timed out"
  refute_called "pr merge"
}

test_failed_query_is_retried() {
  echo 2 > "$GH_STATE/view_failures"
  run_release --project --yes
  assert_status 0
}

test_failed_main_query_never_tags() {
  touch "$GH_STATE/api_failure"
  run_release --project --yes
  assert_status 5
  assert_not_tagged
}

test_red_main_exits_3_without_tag() {
  printf '%s\n' "$(commit_status ci/build FAILURE)" > "$GH_STATE/statuses"
  run_release --project --yes
  assert_status 3
  assert_not_tagged
}

test_no_input_does_not_merge() {
  run_release --project
  assert_status 1
  assert_output "not merged"
  refute_called "pr merge"
  assert_not_tagged
}

test_refused_merge() {
  INPUT='n\n'
  run_release --project
  assert_status 1
  assert_output "Not confirmed: not merged"
  refute_called "pr merge"
  assert_not_tagged
}

test_refused_tag() {
  INPUT='y\nn\n'
  run_release --project
  assert_status 1
  assert_output "0.3.5 not pushed"
  assert_called "pr merge"
  assert_not_tagged
}

test_no_input_for_the_tag_does_not_push_it() {
  INPUT='y\n'
  run_release --project
  assert_status 1
  assert_output "No input to read a confirmation from: 0.3.5 not pushed"
  assert_not_tagged
}
