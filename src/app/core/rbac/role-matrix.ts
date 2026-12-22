export const APP_ROLES = ['Admin', 'Viewer'] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const APP_RESOURCES = [
  'dashboard',
  'children',
  'members',
  'funds',
  'classes',
  'events',
  'documents',
] as const;
export type AppResource = (typeof APP_RESOURCES)[number];

export const PERMISSION_ACTIONS = ['view', 'create', 'update', 'delete'] as const;
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export type ResourcePermissions = Record<PermissionAction, boolean>;
export type RoleMatrix = Record<AppRole, Record<AppResource, ResourcePermissions>>;

const FULL_ACCESS: ResourcePermissions = {
  view: true,
  create: true,
  update: true,
  delete: true,
};

const READ_ONLY: ResourcePermissions = {
  view: true,
  create: false,
  update: false,
  delete: false,
};

function resourcesWith(permissions: ResourcePermissions): Record<AppResource, ResourcePermissions> {
  return Object.fromEntries(
    APP_RESOURCES.map(resource => [resource, { ...permissions }]),
  ) as Record<AppResource, ResourcePermissions>;
}

export const ROLE_MATRIX: RoleMatrix = {
  Admin: resourcesWith(FULL_ACCESS),
  Viewer: resourcesWith(READ_ONLY),
};

export function normalizeRole(type: string | null | undefined): AppRole {
  const normalized = type?.trim().toLowerCase();
  if (normalized === 'admin' || normalized === 'root') {
    return 'Admin';
  }
  return 'Viewer';
}

export function can(role: AppRole, resource: AppResource, action: PermissionAction): boolean {
  return ROLE_MATRIX[role]?.[resource]?.[action] === true;
}
