#!/usr/bin/env bash
#
# Tagging of the merge commit, of scripts/release.sh. Meant to be SOURCED. A
# tag is never moved nor overwritten.
#
# Reads ROOT, ASSUME_YES, PROJECT_VERSION (args.sh), MERGE_COMMIT (merge.sh)
# and REMOTE_TAGS (branch.sh). Sets no global. Uses read_remote_tags,
# remote_tag_commit and ref_exists (branch.sh) and stop (checks.sh).

# Stops the script when the tag <tag> is, on origin or locally, on a commit
# other than MERGE_COMMIT.
check_tag_conflicts() {
  local tag="$1" commit

  commit="$(remote_tag_commit "$tag")"
  if [[ -n "$commit" && "$commit" != "$MERGE_COMMIT" ]]; then
    stop 1 "The tag $tag on origin is on $commit, not on the merge commit $MERGE_COMMIT."
  fi

  if ref_exists "refs/tags/$tag"; then
    commit="$(git -C "$ROOT" rev-parse --quiet --verify "refs/tags/$tag^{commit}")" ||
      commit="an object that is not a commit"
    if [[ "$commit" != "$MERGE_COMMIT" ]]; then
      stop 1 "The local tag $tag is on $commit, not on the merge commit $MERGE_COMMIT."
    fi
  fi
}

# Returns when the push of <tag> is confirmed, or with --yes. Otherwise stops.
confirm_tag() {
  local tag="$1" answer=""

  if [[ "$ASSUME_YES" == "true" ]]; then
    return 0
  fi

  printf 'Push the tag %s on %s? This deploys. [y/N] ' "$tag" "$MERGE_COMMIT"

  if ! read -r answer; then
    echo
    stop 1 "No input to read a confirmation from: $tag not pushed."
  fi

  case "$answer" in
    y | yes) return 0 ;;
    *) stop 1 "Not confirmed: $tag not pushed." ;;
  esac
}

# Pushes the lightweight tag <tag> of MERGE_COMMIT, unless origin has it.
push_tag() {
  local tag="$1"

  if [[ -n "$(remote_tag_commit "$tag")" ]]; then
    echo "The tag $tag is already on origin."
    return 0
  fi

  confirm_tag "$tag"

  if ! ref_exists "refs/tags/$tag"; then
    git -C "$ROOT" tag --no-sign "$tag" "$MERGE_COMMIT" ||
      stop 1 "Could not create the tag $tag."
  fi

  git -C "$ROOT" push --no-follow-tags origin "refs/tags/$tag" ||
    stop 1 "The push of the tag $tag failed."

  echo "Pushed the tag $tag."
}

# Tags MERGE_COMMIT with the released version.
tag_release() {
  # The merge commit is newer than the preflight fetch.
  git -C "$ROOT" fetch origin || stop 1 "git fetch from origin failed."

  read_remote_tags
  check_tag_conflicts "$PROJECT_VERSION"
  push_tag "$PROJECT_VERSION"

  echo "Released $PROJECT_VERSION on $MERGE_COMMIT. Watch CircleCI for the deploy."
}
