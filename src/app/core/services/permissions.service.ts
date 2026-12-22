import { Injectable, computed, inject } from '@angular/core';
import { AuthService } from './auth.service';
import {
  AppResource,
  PermissionAction,
  can as canRole,
  normalizeRole,
} from '../rbac/role-matrix';

@Injectable({ providedIn: 'root' })
export class PermissionsService {
  private readonly auth = inject(AuthService);

  readonly role = computed(() => normalizeRole(this.auth.currentUser()?.type));
  readonly isAdmin = computed(() => this.role() === 'Admin');

  can(resource: AppResource, action: PermissionAction): boolean {
    return canRole(this.role(), resource, action);
  }
}
