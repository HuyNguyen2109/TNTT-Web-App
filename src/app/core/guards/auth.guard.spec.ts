import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { firstValueFrom, Observable, of, throwError } from 'rxjs';
import { AuthGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';
import { User } from '../models/user.model';

const mockUser: User = {
  id: 1,
  username: 'giaoly',
  email: 'giaoly@example.com',
  holyname: 'Maria',
  fullname: 'Nguyễn Thị A',
  phone_number: null,
  birthday: null,
  holy_birthday: null,
  type: 'member',
  class: null,
  avatar: '',
  avatarMimeType: '',
  avatarLocation: '',
  notifications: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('AuthGuard', () => {
  let checkSession: ReturnType<typeof vi.fn>;

  const runGuard = () =>
    TestBed.runInInjectionContext(() =>
      firstValueFrom(
        AuthGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<
          boolean | UrlTree
        >,
      ),
    );

  beforeEach(() => {
    checkSession = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { checkSession } },
      ],
    });
  });

  it('allows activation when the session check succeeds', async () => {
    checkSession.mockReturnValue(of(mockUser));

    await expect(runGuard()).resolves.toBe(true);
    expect(checkSession).toHaveBeenCalledTimes(1);
  });

  it('returns a UrlTree to /login when the session check fails', async () => {
    checkSession.mockReturnValue(throwError(() => new Error('AUTH_REQUIRED')));
    const router = TestBed.inject(Router);

    const result = await runGuard();

    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
  });
});
