# Add release.sh and its parts

Port from citadel, adapted to Ward: `main` sources the parts and ends with `{ main "$@"; exit; }`; each part has a header comment (globals read and set, functions used); check classification makes no `gh` call; keep every file under about 200 lines. Cover the whole safety checklist of the issue.

## Files to Change
- `scripts/release.sh` — entry point (executable).
- `scripts/release/{args,preflight,branch,pr,checks,merge,main_ci,tags}.sh` — one concern each.
