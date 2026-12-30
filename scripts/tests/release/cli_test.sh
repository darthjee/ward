#!/usr/bin/env bash
#
# Tests of the usage, the arguments and the stop conditions.
# Meant to be SOURCED by ../release_test.sh.
#
# Uses fixtures.sh and helpers.sh.

test_no_arguments_prints_the_usage() {
  run_release
  assert_status 0
  assert_output "Usage:"
  assert_output "the tag"
  assert_untouched
}

test_help_wins_over_other_arguments() {
  run_release --bogus --help
  assert_status 0
  assert_output "Usage:"
  assert_untouched
}

test_bad_arguments_exit_2() {
  local arguments
  for arguments in "--bogus" "--yes" "--project 1.2" "--project v1.2.3" "--project --project"; do
    # Word splitting of the arguments is intended.
    run_release $arguments
    assert_status 2
  done
  assert_untouched
}

test_untracked_file_stops() {
  touch "$WORK/untracked"
  run_release --project
  assert_status 1
  assert_output "not clean"
  assert_untouched
}

test_unauthenticated_gh_stops() {
  touch "$GH_STATE/auth_failure"
  run_release --project --yes
  assert_status 1
  assert_output "not authenticated"
  assert_untouched
}

test_dry_run_needs_no_gh_login() {
  touch "$GH_STATE/auth_failure"
  run_release --project --dry-run
  assert_status 0
}

test_version_not_greater_stops() {
  local version
  for version in 0.3.4 0.3.3 0.2.9; do
    run_release --project "$version"
    assert_status 1
    assert_output "not greater"
  done
  assert_untouched
}

test_versions_are_compared_as_numbers() {
  run_release --project 0.3.10 --dry-run
  assert_status 0
}

test_invalid_next_release_stops() {
  edit_readme 's/\[0\.3\.5\]/[next]/'
  run_release --project
  assert_status 1
  assert_output "Invalid version"
  assert_untouched
}

test_tag_on_origin_stops() {
  git -C "$ORIGIN" tag 0.3.5 main
  run_release --project
  assert_status 1
  assert_output "already exists"
  assert_untouched
}

test_local_tag_stops() {
  git -C "$WORK" tag 0.3.5
  run_release --project
  assert_status 1
  assert_output "already exists"
  assert_untouched
}

test_local_release_branch_stops() {
  git -C "$WORK" branch release/project-0.3.5
  run_release --project
  assert_status 1
  assert_output "already exists"
  assert_equals "main" "$(git -C "$WORK" symbolic-ref --short HEAD)"
  assert_equals "" "$(gh_calls)"
}

test_release_branch_on_origin_stops() {
  git -C "$ORIGIN" branch release/project-0.3.5 main
  run_release --project
  assert_status 1
  assert_output "already exists on origin"
  assert_untouched
}

test_untagged_current_version_warns() {
  git -C "$ORIGIN" tag -d 0.3.4 >/dev/null
  git -C "$WORK" tag -d 0.3.4 >/dev/null
  run_release --project --dry-run
  assert_status 0
  assert_output "Warning: the current version 0.3.4 has no tag on origin"
}

test_dry_run_stops_after_the_commit() {
  run_release --project --dry-run
  assert_status 0
  assert_equals "Release project 0.3.5" \
    "$(git -C "$WORK" log -1 --format=%s release/project-0.3.5)"
  assert_equals "$(origin_ref main)" "$(git -C "$WORK" rev-parse 'release/project-0.3.5^')"
  assert_equals "" "$(origin_ref refs/heads/release/project-0.3.5)"
  assert_equals "" "$(gh_calls)"
}
