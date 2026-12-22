import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { AuthService } from '../../../core/services/auth.service';
import { User } from '../../../core/models/user.model';
import { TopbarComponent } from './topbar.component';

const baseUser: User = {
  id: 1,
  username: 'giao.ly',
  email: 'giao.ly@example.com',
  holyname: 'Maria',
  fullname: 'Maria Giao Ly',
  phone_number: null,
  birthday: null,
  holy_birthday: null,
  type: 'Member',
  class: null,
  avatar: '',
  avatarMimeType: '',
  avatarLocation: '',
  notifications: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function createFakeAuth(initialUser: User | null) {
  const currentUser = signal<User | null>(initialUser);
  return {
    currentUser,
    isAuthenticated: computed(() => currentUser() !== null),
    displayName: computed(() => {
      const user = currentUser();
      if (!user) return '';
      return user.fullname?.trim() || user.username;
    }),
    logout: vi.fn(),
  };
}

describe('TopbarComponent', () => {
  async function setup(user: User | null, showMenu = true) {
    const fakeAuth = createFakeAuth(user);

    await TestBed.configureTestingModule({
      imports: [TopbarComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: AuthService, useValue: fakeAuth },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('vi', {
      AUTH: { LOGIN_BUTTON: 'Đăng nhập', USER_PLACEHOLDER: 'Người dùng' },
      NAV: { LOGOUT: 'Đăng xuất', MENU: 'Mở menu' },
    });
    translate.use('vi');

    const fixture = TestBed.createComponent(TopbarComponent);
    if (!showMenu) fixture.componentRef.setInput('showMenu', false);
    fixture.detectChanges();

    return { fixture, fakeAuth };
  }

  it('shows only a Login button when signed out and navigates to /login on click', async () => {
    const { fixture } = await setup(null);
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const loginButton = fixture.nativeElement.querySelector(
      'button.layout-topbar-login',
    ) as HTMLButtonElement | null;
    expect(loginButton).not.toBeNull();
    expect(loginButton?.getAttribute('aria-label')).toBe('Đăng nhập');
    expect(loginButton?.textContent?.trim()).toContain('Đăng nhập');
    expect(loginButton?.querySelector('i.pi-sign-in')?.getAttribute('aria-hidden')).toBe('true');

    expect(fixture.nativeElement.querySelector('.layout-topbar-username')).toBeNull();
    expect(fixture.nativeElement.querySelector('.p-avatar')).toBeNull();
    expect(fixture.nativeElement.querySelector('.pi-sign-out')).toBeNull();
    expect(fixture.nativeElement.querySelector('.layout-menu-button')).toBeNull();

    loginButton?.click();

    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });

  it('shows avatar, display name and Logout instead of Login when signed in', async () => {
    const { fixture } = await setup(baseUser);

    expect(fixture.nativeElement.querySelector('button.layout-topbar-login')).toBeNull();
    const menuButton = fixture.nativeElement.querySelector(
      'button.layout-menu-button',
    ) as HTMLButtonElement | null;
    expect(menuButton).not.toBeNull();
    expect(menuButton?.getAttribute('aria-label')).toBe('Mở menu');

    const avatar = fixture.nativeElement.querySelector('.p-avatar') as HTMLElement | null;
    expect(avatar).not.toBeNull();
    expect(avatar?.querySelector('.p-avatar-label')?.textContent?.trim()).toBe('ML');

    const username = fixture.nativeElement.querySelector(
      '.layout-topbar-username',
    ) as HTMLElement | null;
    expect(username?.textContent?.trim()).toBe('Maria Giao Ly');

    const logoutButton = fixture.nativeElement.querySelector(
      'button .pi-sign-out',
    )?.closest('button') as HTMLButtonElement | null;
    expect(logoutButton).not.toBeNull();
    expect(logoutButton?.getAttribute('aria-label')).toBe('Đăng xuất');
    expect(logoutButton?.textContent).toContain('Đăng xuất');
  });

  it('uses the placeholder name when the signed-in user has no display name', async () => {
    const { fixture } = await setup({ ...baseUser, username: '', fullname: '' });

    const username = fixture.nativeElement.querySelector(
      '.layout-topbar-username',
    ) as HTMLElement | null;
    expect(username?.textContent?.trim()).toBe('Người dùng');
    expect(fixture.nativeElement.querySelector('.p-avatar-label')?.textContent?.trim()).toBe('U');
  });

  it('calls auth.logout() when the Logout button is clicked', async () => {
    const { fixture, fakeAuth } = await setup(baseUser);

    const logoutButton = fixture.nativeElement.querySelector(
      'button .pi-sign-out',
    )?.closest('button') as HTMLButtonElement | null;
    logoutButton?.click();

    expect(fakeAuth.logout).toHaveBeenCalledTimes(1);
  });

  it('hides the hamburger on public pages even when signed in', async () => {
    const { fixture } = await setup(baseUser, false);

    expect(fixture.nativeElement.querySelector('.layout-menu-button')).toBeNull();
  });
});
