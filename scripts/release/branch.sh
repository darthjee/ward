#!/usr/bin/env bash
#
# The release branch of scripts/release.sh: version resolution, checks, branch,
# bump, commit and push. Meant to be SOURCED.
#
# Reads ROOT, DRY_RUN and VERSION_FORMAT (args.sh). Reads and sets
# PROJECT_VERSION, and sets RELEASE_BRANCH. Uses valid_version (args.sh) and
# fail (preflight.sh).
#
# It checks out another commit, so every script it needs must be sourced before
# it runs; bump_version.sh is deliberately the one of the checked out commit.
# shellcheck disable=SC2034

# Name of the release branch
RELEASE_BRANCH=""

# Output of git ls-remote --tags origin
REMOTE_TAGS=""

# Prints the version of the README line labelled <label> in origin/main.
readme_version() {
  local label="$1" readme

  readme="$(git -C "$ROOT" show origin/main:README.md)" ||
    fail "Could not read the README of origin/main."

  printf '%s\n' "$readme" |
    sed -n "s|.*\*\*${label}:\*\* \[\([^]]*\)\].*|\1|p"
}

# Succeeds when version $1 is greater than version $2, compared field by field
# as numbers.
version_greater() {
  local index
  local -a left right

  IFS='.' read -r -a left <<<"$1"
  IFS='.' read -r -a right <<<"$2"

  for index in 0 1 2; do
    if ((10#${left[index]} > 10#${right[index]})); then
      return 0
    fi
    if ((10#${left[index]} < 10#${right[index]})); then
      return 1
    fi
  done

  return 1
}

# Succeeds when the local ref <ref> exists.
ref_exists() {
  git -C "$ROOT" show-ref --verify --quiet "$1"
}

# Sets REMOTE_TAGS. A failed query stops the script: it is never read as "no
# tags".
read_remote_tags() {
  REMOTE_TAGS="$(git -C "$ROOT" ls-remote --tags origin)" ||
    fail "Could not list the tags of origin."
}

# Prints the commit of <tag> in REMOTE_TAGS, the peeled one for an annotated
# tag, or nothing when origin does not have it.
remote_tag_commit() {
  local tag="$1" sha ref plain="" peeled=""

  while read -r sha ref; do
    case "$ref" in
      "refs/tags/$tag") plain="$sha" ;;
      "refs/tags/$tag^{}") peeled="$sha" ;;
    esac
  done <<<"$REMOTE_TAGS"

  printf '%s\n' "${peeled:-$plain}"
}

# Fails when the release branch exists, locally or on origin.
require_no_release_branch() {
  local heads

  if ref_exists "refs/heads/$RELEASE_BRANCH"; then
    fail "The branch $RELEASE_BRANCH already exists. Delete it to start over."
  fi

  heads="$(git -C "$ROOT" ls-remote --heads origin "refs/heads/$RELEASE_BRANCH")" ||
    fail "Could not list the branches of origin."

  if [[ -n "$heads" ]]; then
    fail "The branch $RELEASE_BRANCH already exists on origin."
  fi
}

# Resolves PROJECT_VERSION against origin/main and fails when it cannot be
# released. Changes nothing.
resolve_version() {
  local current

  current="$(readme_version "Current Version")" || exit 1
  valid_version "$current" ||
    fail "Could not read the Current Version from the README of origin/main."

  if [[ -z "$PROJECT_VERSION" ]]; then
    PROJECT_VERSION="$(readme_version "Next Release")" || exit 1
  fi

  valid_version "$PROJECT_VERSION" ||
    fail "Invalid version, X.Y.Z expected: '$PROJECT_VERSION'"

  version_greater "$PROJECT_VERSION" "$current" ||
    fail "$PROJECT_VERSION is not greater than the current version $current."

  read_remote_tags

  if [[ -n "$(remote_tag_commit "$PROJECT_VERSION")" ]] ||
    ref_exists "refs/tags/$PROJECT_VERSION"; then
    fail "The tag $PROJECT_VERSION already exists."
  fi

  RELEASE_BRANCH="release/project-$PROJECT_VERSION"
  require_no_release_branch

  if [[ -z "$(remote_tag_commit "$current")" ]]; then
    printf 'Warning: the current version %s has no tag on origin.\n' "$current" >&2
  fi
}

# Commits the bump, and fails when it changed nothing.
commit_bump() {
  local status=0

  git -C "$ROOT" add -u || fail "git add failed."
  git -C "$ROOT" diff --cached --quiet || status=$?

  case "$status" in
    0) fail "There is nothing to release: the version bump changed nothing." ;;
    1)
      git -C "$ROOT" commit --quiet -m "Release project $PROJECT_VERSION" ||
        fail "git commit failed."
      ;;
    *) fail "git diff failed." ;;
  esac
}

# Prepares and pushes the release branch. Exits 0 before the push on a dry
# run. The release branch is left checked out.
prepare_release_branch() {
  resolve_version

  git -C "$ROOT" checkout --quiet --no-track -b "$RELEASE_BRANCH" origin/main ||
    fail "Could not create $RELEASE_BRANCH."

  (cd "$ROOT" && ./scripts/bump_version.sh "$PROJECT_VERSION") ||
    fail "The version bump failed."

  commit_bump

  if [[ "$DRY_RUN" == "true" ]]; then
    echo "Dry run: the release commit is on the local branch $RELEASE_BRANCH. Nothing was pushed."
    echo "Delete the branch before releasing: git checkout main && git branch -D $RELEASE_BRANCH"
    exit 0
  fi

  git -C "$ROOT" push -u origin "$RELEASE_BRANCH" ||
    fail "git push of $RELEASE_BRANCH failed."

  echo "Pushed $RELEASE_BRANCH."
}
