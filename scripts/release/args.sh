#!/usr/bin/env bash
#
# Usage, argument parsing and validation of scripts/release.sh. Meant to be
# SOURCED.
#
# Sets RELEASE_PROJECT, PROJECT_VERSION, ASSUME_YES and DRY_RUN, read by the
# other sourced scripts. Uses no function of the other parts.
# shellcheck disable=SC2034

# "true" when the project is to be released
RELEASE_PROJECT="false"
# Explicit version of the project, empty when omitted
PROJECT_VERSION=""

ASSUME_YES="false"
DRY_RUN="false"

# Format of a release version
VERSION_FORMAT='^[0-9]+\.[0-9]+\.[0-9]+$'

usage() {
  cat <<'USAGE'
Usage:
  scripts/release.sh --project [X.Y.Z] [--yes] [--dry-run]
  scripts/release.sh --help
  scripts/release.sh

Targets (required):
  --project [X.Y.Z]  release the application
                     (default: README's "Next Release" version)

Options:
  --yes      skip the confirmation prompts of the merge AND of the tag: the tag
             push deploys the application
  --dry-run  stop after the local commit: no push, PR, merge or tag
  --help     print this usage and exit
USAGE
}

# Prints <message> to stderr and exits with the argument error code.
argument_error() {
  printf '%s\n' "$1" >&2
  exit 2
}

# Succeeds when $1 is an X.Y.Z version.
valid_version() {
  [[ "$1" =~ $VERSION_FORMAT ]]
}

# Parses the command line into the globals above. Exits 0 after printing the
# usage, or 2 on the first invalid argument.
parse_args() {
  local arg

  if [[ $# -eq 0 ]]; then
    usage
    exit 0
  fi

  # --help wins over everything else, including invalid arguments.
  for arg in "$@"; do
    if [[ "$arg" == "--help" ]]; then
      usage
      exit 0
    fi
  done

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --project)
        if [[ "$RELEASE_PROJECT" == "true" ]]; then
          argument_error "--project given more than once. See --help."
        fi
        RELEASE_PROJECT="true"

        # An empty value is taken too, and is a malformed version.
        if [[ $# -gt 1 && "$2" != -* ]]; then
          valid_version "$2" || argument_error "Invalid version for --project: $2"
          PROJECT_VERSION="$2"
          shift
        fi
        ;;
      --yes) ASSUME_YES="true" ;;
      --dry-run) DRY_RUN="true" ;;
      *) argument_error "Unknown argument: $1. See --help." ;;
    esac
    shift
  done

  if [[ "$RELEASE_PROJECT" != "true" ]]; then
    argument_error "--project is required. See --help."
  fi
}
