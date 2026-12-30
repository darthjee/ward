#!/usr/bin/env bash
#
# Tests of the check classification.
# Meant to be SOURCED by ../release_test.sh.
#
# Uses helpers.sh.

test_no_checks_is_pending() {
  assert_equals "pending" "$(classify "")"
}

test_green_needs_the_test_check_run() {
  assert_equals "green" "$(classify "$(check_run test COMPLETED SUCCESS)")"
  assert_equals "pending" "$(classify "$(check_run build COMPLETED SUCCESS)")"
  assert_equals "pending" "$(classify "$(commit_status test SUCCESS)")"
  assert_equals "pending" "$(classify "$(check_run test COMPLETED SKIPPED)")"
  assert_equals "pending" "$(classify "$(check_run test IN_PROGRESS "")")"
}

test_other_checks_must_pass() {
  local ok
  ok="$(check_run test COMPLETED SUCCESS)"

  assert_equals "green" "$(classify "$ok" "$(check_run a COMPLETED NEUTRAL)" \
    "$(check_run b COMPLETED SKIPPED)" "$(commit_status c SUCCESS)")"
  assert_equals "red" "$(classify "$ok" "$(check_run GitGuardian COMPLETED FAILURE)")"
  assert_equals "red" "$(classify "$ok" "$(check_run a COMPLETED CANCELLED)")"
  assert_equals "red" "$(classify "$ok" "$(commit_status c ERROR)")"
  assert_equals "pending" "$(classify "$ok" "$(check_run a QUEUED "")")"
  assert_equals "pending" "$(classify "$ok" "$(commit_status c PENDING)")"
}

test_codacy_checks_are_ignored() {
  assert_equals "green" "$(classify "$(check_run test COMPLETED SUCCESS)" \
    "$(check_run "Codacy Static Code Analysis" COMPLETED FAILURE)" \
    "$(commit_status "Codacy Coverage" PENDING)")"
}
