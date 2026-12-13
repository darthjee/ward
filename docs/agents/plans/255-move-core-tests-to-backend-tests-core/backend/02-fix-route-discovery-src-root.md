# Fix SRC_ROOT in route-discovery

`backend/tests/core/support/route-discovery.ts` computes the source root from its own location. Before the move it was `resolve(__dirname, '..', '..', '..')`, which pointed at `backend/src`. After the move the same expression points at `backend/`. The controller walk would then scan `node_modules` or find nothing.

Changes:
- Change `SRC_ROOT` to `resolve(__dirname, '..', '..', '..', 'src')`.
- Keep the `tests` folder skip in `findControllerFiles`. Other modules still have `src/<module>/tests/` until their own sub-issues land.
- In the header comment, replace the `core/tests/` mention with `tests/core/`.

Two coverage specs depend on this walk:
- `cache/cache-policy.coverage.spec.ts`
- `owner/min-org-role.coverage.spec.ts`

They must still discover every controller in `KNOWN_CONTROLLERS`. Confirm this when you run the unit suite.

## Files to Change
- `backend/tests/core/support/route-discovery.ts`:
  - `SRC_ROOT` gains the `'src'` segment.
  - The header comment path is updated.
