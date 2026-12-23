# Role Matrix — Foundation

Single source of truth: `src/app/core/rbac/role-matrix.ts` (`APP_ROLES`, `APP_RESOURCES`, `PERMISSION_ACTIONS`, `ROLE_MATRIX`, `normalizeRole`, `can`).

## Matrix (current modules)

| Resource | Admin view | Admin create | Admin update | Admin delete | Viewer view | Viewer create | Viewer update | Viewer delete |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `dashboard` | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| `children` | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| `members` | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| `funds` | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| `classes` | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| `events` | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| `documents` | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |

- **Admin**: full access to every current resource/action.
- **Viewer**: read-only (`view` only) for every current resource.

Detailed feature-level functionality is **TBD** and will be refined later; this foundation is matrix-driven so it can be extended without changing guards, sidebar, or list templates.

## Backend `type` normalization

`normalizeRole(type)` trims and lowercases the backend `user.type` (from the JWT / `/api/v1/users/me`):

| Backend `user.type` | `AppRole` |
| --- | --- |
| `Admin`, `admin`, `root` (case-insensitive, trimmed) | `Admin` |
| `Viewer`, `Member`, anything else, `null`, `undefined` | `Viewer` |

Legacy `Member` maps to `Viewer` for now; a native backend `Viewer` type can be added later without frontend matrix changes.

## Enforcement

- **Service**: `PermissionsService` (`src/app/core/services/permissions.service.ts`) derives reactive `role`, `isAdmin`, and `can(resource, action)` signals/methods from `AuthService.currentUser()?.type`.
- **Route guard**: `PermissionGuard` (`src/app/core/guards/permission.guard.ts`) reads `route.data['resource']`, allows if `can(resource, 'view')`, otherwise redirects to `/access-denied`. Applied to each protected feature route in `src/app/app.routes.ts` alongside the parent `AuthGuard`.
- **Sidebar**: nav items are keyed by `AppResource`; `visibleNavItems` only renders items where `can(resource, 'view')` is true.
- **UI gating**: feature list templates render create/update/delete controls only when the matrix permits the action (`children`, `members`, `classes`, `events`, `documents` upload/delete, `funds` both tables). Search and read-only views (including document download) remain visible.
