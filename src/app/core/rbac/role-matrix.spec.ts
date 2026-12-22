import {
  APP_RESOURCES,
  APP_ROLES,
  PERMISSION_ACTIONS,
  ROLE_MATRIX,
  AppResource,
  AppRole,
  PermissionAction,
  can,
  normalizeRole,
} from './role-matrix';

describe('role matrix', () => {
  const expectedResources: AppResource[] = [
    'dashboard',
    'children',
    'members',
    'funds',
    'classes',
    'events',
    'documents',
  ];
  const expectedActions: PermissionAction[] = ['view', 'create', 'update', 'delete'];

  it('defines the expected roles, resources and actions', () => {
    expect(APP_ROLES).toEqual(['Admin', 'Viewer']);
    expect(APP_RESOURCES).toEqual(expectedResources);
    expect(PERMISSION_ACTIONS).toEqual(expectedActions);
  });

  it('covers every role, resource and action with a boolean', () => {
    for (const role of APP_ROLES) {
      for (const resource of expectedResources) {
        for (const action of expectedActions) {
          expect(typeof ROLE_MATRIX[role][resource][action]).toBe('boolean');
        }
      }
    }
  });

  it('grants Admin full access to every resource and action', () => {
    for (const resource of expectedResources) {
      for (const action of expectedActions) {
        expect(ROLE_MATRIX.Admin[resource][action]).toBe(true);
      }
    }
  });

  it('limits Viewer to view-only access for every resource', () => {
    for (const resource of expectedResources) {
      expect(ROLE_MATRIX.Viewer[resource].view).toBe(true);
      for (const action of ['create', 'update', 'delete'] as const) {
        expect(ROLE_MATRIX.Viewer[resource][action]).toBe(false);
      }
    }
  });

  describe('normalizeRole', () => {
    it.each([
      ['Admin', 'Admin'],
      ['admin', 'Admin'],
      ['  ADMIN  ', 'Admin'],
      ['root', 'Admin'],
      ['  Root ', 'Admin'],
      ['Viewer', 'Viewer'],
      ['viewer', 'Viewer'],
      ['Member', 'Viewer'],
      ['member', 'Viewer'],
      ['something-else', 'Viewer'],
      ['', 'Viewer'],
      [null, 'Viewer'],
      [undefined, 'Viewer'],
    ] as const)('maps %j to %s', (type, expected) => {
      expect(normalizeRole(type)).toBe(expected);
    });
  });

  describe('can', () => {
    it('returns true for permitted role/resource/action combinations', () => {
      expect(can('Admin', 'children', 'delete')).toBe(true);
      expect(can('Viewer', 'dashboard', 'view')).toBe(true);
    });

    it('returns false for denied role/resource/action combinations', () => {
      expect(can('Viewer', 'children', 'create')).toBe(false);
      expect(can('Viewer', 'funds', 'update')).toBe(false);
    });

    it('returns false for unknown roles, resources or actions', () => {
      expect(can('Owner' as AppRole, 'children', 'view')).toBe(false);
      expect(can('Admin', 'settings' as AppResource, 'view')).toBe(false);
      expect(can('Admin', 'children', 'export' as PermissionAction)).toBe(false);
      expect(can(null as unknown as AppRole, 'children', 'view')).toBe(false);
    });
  });
});
