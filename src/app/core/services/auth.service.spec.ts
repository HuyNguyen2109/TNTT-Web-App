import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';
import { User } from '../models/user.model';

const baseUser: User = {
  id: 1,
  username: 'huy.nguyen',
  email: 'huy.nguyen@example.com',
  holyname: null,
  fullname: '',
  phone_number: null,
  birthday: null,
  holy_birthday: null,
  type: 'Admin',
  class: null,
  avatar: '',
  avatarMimeType: '',
  avatarLocation: '',
  notifications: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('fetches the logged-in user from /api/v1/users/me and exposes the username when fullname is empty', async () => {
    const pending = firstValueFrom(service.checkSession());

    const req = http.expectOne('/api/v1/users/me');
    expect(req.request.method).toBe('GET');
    req.flush({ success: true, data: baseUser });

    await expect(pending).resolves.toEqual(baseUser);
    expect(service.currentUser()).toEqual(baseUser);
    expect(service.isAuthenticated()).toBe(true);
    expect(service.displayName()).toBe('huy.nguyen');
  });

  it('prefers fullname over username when both are present', async () => {
    const pending = firstValueFrom(service.checkSession());

    http.expectOne('/api/v1/users/me').flush({
      success: true,
      data: { ...baseUser, fullname: 'Nguyễn Văn A' },
    });

    await pending;
    expect(service.displayName()).toBe('Nguyễn Văn A');
  });

  it('clears the current user when the session check fails', async () => {
    const pending = firstValueFrom(service.checkSession());

    http.expectOne('/api/v1/users/me').flush(
      { success: false },
      { status: 401, statusText: 'Unauthorized' },
    );

    await expect(pending).rejects.toBeTruthy();
    expect(service.currentUser()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(service.displayName()).toBe('');
  });
});
