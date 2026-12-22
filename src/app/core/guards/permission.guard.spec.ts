import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { PermissionsService } from '../services/permissions.service';
import { PermissionGuard } from './permission.guard';

describe('PermissionGuard', () => {
  let can: ReturnType<typeof vi.fn>;
  let router: Router;

  const runGuard = (resource?: string) => {
    const route = {
      data: resource === undefined ? {} : { resource },
    } as unknown as ActivatedRouteSnapshot;
    return TestBed.runInInjectionContext(() =>
      PermissionGuard(route, {} as RouterStateSnapshot),
    ) as boolean | UrlTree;
  };

  beforeEach(() => {
    can = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: PermissionsService, useValue: { can } },
      ],
    });
    router = TestBed.inject(Router);
  });

  it('allows activation when the current role can view the route resource', () => {
    can.mockReturnValue(true);

    expect(runGuard('children')).toBe(true);
    expect(can).toHaveBeenCalledWith('children', 'view');
  });

  it('redirects to /access-denied when the current role cannot view the route resource', () => {
    can.mockReturnValue(false);

    const result = runGuard('funds');

    expect(can).toHaveBeenCalledWith('funds', 'view');
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/access-denied');
  });

  it('allows activation when no resource is configured on the route', () => {
    expect(runGuard()).toBe(true);
    expect(can).not.toHaveBeenCalled();
  });
});
