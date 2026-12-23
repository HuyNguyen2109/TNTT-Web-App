import { routes } from './app.routes';
import { AuthGuard } from './core/guards/auth.guard';
import { PermissionGuard } from './core/guards/permission.guard';
import { AppResource } from './core/rbac/role-matrix';

describe('app routes', () => {
  const shellRoute = routes.find(route =>
    route.children?.some(child => child.path === 'dashboard'),
  );
  const featureRoutes = (shellRoute?.children ?? []).filter(
    child => child.path && child.path !== '',
  );

  it('keeps AuthGuard on the authenticated shell route', () => {
    expect(shellRoute?.canActivate).toContain(AuthGuard);
  });

  it('guards every feature route with PermissionGuard and its resource', () => {
    const expectedResources: AppResource[] = [
      'dashboard',
      'children',
      'members',
      'funds',
      'classes',
      'events',
      'documents',
    ];

    expect(featureRoutes.map(route => route.path)).toEqual(expectedResources);
    for (const resource of expectedResources) {
      const route = featureRoutes.find(candidate => candidate.path === resource);
      expect(route?.canActivate).toContain(PermissionGuard);
      expect(route?.data?.['resource']).toBe(resource);
    }
  });
});
