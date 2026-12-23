import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AppResource } from '../rbac/role-matrix';
import { PermissionsService } from '../services/permissions.service';

export const PermissionGuard: CanActivateFn = route => {
  const permissions = inject(PermissionsService);
  const router = inject(Router);
  const resource = route.data?.['resource'] as AppResource | undefined;

  if (!resource) {
    return true;
  }

  if (permissions.can(resource, 'view')) {
    return true;
  }

  return router.createUrlTree(['/access-denied']);
};
