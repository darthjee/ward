# Fix bump_version.sh

Replace `sed -i ''` with a portable rewrite through a temporary file. Run every check (all four lines present, version in X.Y.Z form) before writing anything; running it twice with the same version must be harmless.

## Files to Change
- `scripts/bump_version.sh` — portable, check-then-write, idempotent.
