# Move the source files

After recording the baseline (see the notes in [backend.md](../backend.md)), `git mv` the four files and fix their relative imports, keeping the `.js` extension:

- `admin.controller.ts`: `./admin.service.js` and the two `./dto/...` imports stay as they are; `./entities/...` becomes `../entities/...`; `../core/...` becomes `../../core/...`.
- `admin.service.ts`: `./dto/admin-update-user.dto.js` stays; `assert-any-field-present`, `auth.service`, `entities/*`, `password-reset.service`, `token.service` and `user-update.service` go from `./` to `../`; `../core/...` and `../mail/...` gain one more `../`.
- `admin-update-user.dto.ts`: `./user-field-changes.dto.js` becomes `../../dto/user-field-changes.dto.js`.
- `search-users.dto.ts`: `../entities/user.entity.js` becomes `../../entities/user.entity.js`.
- `auth.module.ts`: import `AdminController` and `AdminService` from `./admin/...`.

## Files to Change

- `backend/src/auth/admin.controller.ts` → `backend/src/auth/admin/admin.controller.ts`
- `backend/src/auth/admin.service.ts` → `backend/src/auth/admin/admin.service.ts`
- `backend/src/auth/dto/admin-update-user.dto.ts` → `backend/src/auth/admin/dto/admin-update-user.dto.ts`
- `backend/src/auth/dto/search-users.dto.ts` → `backend/src/auth/admin/dto/search-users.dto.ts`
- `backend/src/auth/auth.module.ts` — two import paths
