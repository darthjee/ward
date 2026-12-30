#!/usr/bin/env bash
#
# Tests of the tagging and of full runs.
# Meant to be SOURCED by ../release_test.sh.
#
# Reads PR_LINK. Uses fixtures.sh and helpers.sh.

test_tag_already_on_the_merge_commit_is_skipped() {
  echo 'git -C "$GH_ORIGIN" tag -a -m release 0.3.5 main' > "$GH_STATE/after_merge"
  run_release --project --yes
  assert_status 0
  assert_output "already on origin"
  refute_output "Pushed the tag"
}

test_tag_on_another_commit_stops() {
  local previous
  previous="$(origin_ref main)"
  echo 'git -C "$GH_ORIGIN" tag 0.3.5 main~1' > "$GH_STATE/after_merge"
  run_release --project --yes
  assert_status 1
  assert_output "not on the merge commit"
  assert_equals "$previous" "$(origin_ref refs/tags/0.3.5)"
}

test_full_run_tags_the_merge_commit() {
  local head
  INPUT='y\ny\n'
  run_release --project
  assert_status 0
  head="$(origin_ref refs/heads/release/project-0.3.5)"
  assert_called "pr create --base main --head release/project-0.3.5"
  assert_called "pr merge $PR_LINK --squash --match-head-commit $head"
  assert_called "commits/$(origin_ref main)/check-runs"
  assert_called "commits/$(origin_ref main)/status"
  assert_equals "$(origin_ref main)" "$(origin_ref refs/tags/0.3.5)"
}

test_pr_merged_by_someone_else_is_tagged() {
  pr_view MERGED UNKNOWN UNKNOWN
  git -C "$ORIGIN" rev-parse main > "$GH_STATE/merge_commit"
  run_release --project --yes
  assert_status 0
  refute_called "pr merge"
  assert_equals "$(origin_ref main)" "$(origin_ref refs/tags/0.3.5)"
}
