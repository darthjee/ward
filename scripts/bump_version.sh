#!/usr/bin/env bash

set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
README="$ROOT/README.md"
FE_PACKAGE="$ROOT/frontend/package.json"
BE_PACKAGE="$ROOT/backend/package.json"

VERSION_FORMAT='^[0-9]+\.[0-9]+\.[0-9]+$'
REPO_URL='https://github.com/[^/]*/[^/]*'
CURRENT_LINE="\*\*Current Version:\*\* \[[0-9.]*\](\(${REPO_URL}\)/releases/tag/[0-9.]*)"
NEXT_LINE="\*\*Next Release:\*\* \[[0-9.]*\](\(${REPO_URL}\)/compare/[0-9.]*\.\.\.main)"
PACKAGE_LINE='"version": "[0-9.]*"'

fail() {
  echo "Error: $1" >&2
  exit 1
}

require_line() {
  local pattern="$1" file="$2" label="$3"

  grep -q "$pattern" "$file" 2>/dev/null || fail "$label not found in $file"
}

# Rewrites a file through a temporary copy, since "sed -i" differs between
# macOS and Linux. Copying the content back keeps the file permissions.
edit_file() {
  local expression="$1" file="$2"

  sed "$expression" "$file" > "$TMP_FILE"
  cat "$TMP_FILE" > "$file"
}

require_line "$CURRENT_LINE" "$README" "Current Version line"
require_line "$NEXT_LINE" "$README" "Next Release line"
require_line "$PACKAGE_LINE" "$FE_PACKAGE" '"version" field'
require_line "$PACKAGE_LINE" "$BE_PACKAGE" '"version" field'

if [ $# -ge 1 ]; then
  new_version="$1"
else
  # Extract current Next Release version from README
  new_version=$(sed -n 's|.*\*\*Next Release:\*\* \[\([0-9.]*\)\].*|\1|p' "$README")
fi

# Validate semver format
[[ "$new_version" =~ $VERSION_FORMAT ]] || fail "version must be in X.Y.Z format"

# Compute next release (increment patch)
IFS='.' read -r major minor patch <<< "$new_version"
next_release="${major}.${minor}.$((10#$patch + 1))"

echo "New version:  $new_version"
echo "Next release: $next_release"

TMP_FILE="$(mktemp)"
trap 'rm -f "$TMP_FILE"' EXIT

# Update README Current Version line
edit_file "s|${CURRENT_LINE}|**Current Version:** [${new_version}](\1/releases/tag/${new_version})|" "$README"

# Update README Next Release line
edit_file "s|${NEXT_LINE}|**Next Release:** [${next_release}](\1/compare/${new_version}...main)|" "$README"

# Update frontend/package.json version
edit_file "s|${PACKAGE_LINE}|\"version\": \"${new_version}\"|" "$FE_PACKAGE"

# Update backend/package.json version
edit_file "s|${PACKAGE_LINE}|\"version\": \"${new_version}\"|" "$BE_PACKAGE"

echo "Done."
