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
  async function setup(user: User | null) {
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
      NAV: {
        LOGOUT: 'Đăng xuất',
        MENU: 'Mở menu',
        USER_MENU: 'Menu tài khoản',
        USER_MENU_FOR: 'Menu tài khoản của {{name}}',
        NOTIFICATIONS: 'Thông báo',
        NOTIFICATIONS_EMPTY: 'Chưa có thông báo mới',
      },
    });
    translate.use('vi');

    const fixture = TestBed.createComponent(TopbarComponent);
    fixture.detectChanges();

    return { fixture, fakeAuth };
  }

  afterEach(() => {
    document
      .querySelectorAll(
        '.layout-topbar-user-menu, .layout-topbar-notifications-panel, .p-popover, .p-menu-overlay',
      )
      .forEach(node => node.remove());
  });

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
    expect(fixture.nativeElement.querySelector('.layout-topbar-logo')).toBeNull();
    expect(fixture.nativeElement.querySelector('.pi-bell')).toBeNull();

    loginButton?.click();

    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });

  it('renders no hamburger, logo or standalone logout button when signed in', async () => {
    const { fixture } = await setup(baseUser);

    expect(fixture.nativeElement.querySelector('button.layout-topbar-login')).toBeNull();
    expect(fixture.nativeElement.querySelector('.layout-menu-button')).toBeNull();
    expect(fixture.nativeElement.querySelector('.pi-bars')).toBeNull();
    expect(fixture.nativeElement.querySelector('.layout-topbar-logo')).toBeNull();

    const headerText = fixture.nativeElement.querySelector('.layout-topbar')?.textContent ?? '';
    expect(headerText).not.toContain('Xứ Đoàn');

    // Logout only lives inside the popup user menu, not as a standalone button.
    const visibleSignOutIcons = Array.from(
      fixture.nativeElement.querySelectorAll('button i.pi-sign-out'),
    );
    expect(visibleSignOutIcons).toHaveLength(0);
  });

  it('shows the notification button and user menu trigger when signed in', async () => {
    const { fixture } = await setup(baseUser);

    const notificationButton = fixture.nativeElement.querySelector(
      'button.layout-topbar-notification',
    ) as HTMLButtonElement | null;
    expect(notificationButton).not.toBeNull();
    expect(notificationButton?.getAttribute('aria-label')).toBe('Thông báo');
    expect(notificationButton?.querySelector('i.pi-bell')?.getAttribute('aria-hidden')).toBe(
      'true',
    );

    const trigger = fixture.nativeElement.querySelector(
      'button.layout-topbar-user',
    ) as HTMLButtonElement | null;
    expect(trigger).not.toBeNull();
    expect(trigger?.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');
    expect(trigger?.getAttribute('aria-label')).toBe('Menu tài khoản của Maria Giao Ly');

    const avatar = trigger?.querySelector('.p-avatar') as HTMLElement | null;
    expect(avatar).not.toBeNull();
    expect(avatar?.querySelector('.p-avatar-label')?.textContent?.trim()).toBe('ML');

    const username = trigger?.querySelector('.layout-topbar-username') as HTMLElement | null;
    expect(username?.textContent?.trim()).toBe('Maria Giao Ly');
    expect(trigger?.querySelector('.pi-chevron-down')).not.toBeNull();
  });

  it('uses the placeholder name when the signed-in user has no display name', async () => {
    const { fixture } = await setup({ ...baseUser, username: '', fullname: '' });

    const username = fixture.nativeElement.querySelector(
      '.layout-topbar-username',
    ) as HTMLElement | null;
    expect(username?.textContent?.trim()).toBe('Người dùng');
    expect(fixture.nativeElement.querySelector('.p-avatar-label')?.textContent?.trim()).toBe('U');
    expect(
      (
        fixture.nativeElement.querySelector(
          'button.layout-topbar-user',
        ) as HTMLButtonElement | null
      )?.getAttribute('aria-label'),
    ).toBe('Menu tài khoản của Người dùng');
  });

  it('opens an accessible notifications panel when the bell is clicked', async () => {
    const { fixture } = await setup(baseUser);

    const notificationButton = fixture.nativeElement.querySelector(
      'button.layout-topbar-notification',
    ) as HTMLButtonElement;
    expect(
      fixture.nativeElement.querySelector('.layout-topbar-notification-dot'),
    ).toBeNull();

    notificationButton.click();
    fixture.detectChanges();

    const panel = document.querySelector(
      '.layout-topbar-notifications-panel',
    ) as HTMLElement | null;
    expect(panel).not.toBeNull();
    expect(panel?.getAttribute('aria-label')).toBe('Thông báo');
    expect(panel?.textContent).toContain('Thông báo');
    expect(panel?.textContent).toContain('Chưa có thông báo mới');
  });

  it('renders the user notification list when notifications are present', async () => {
    const { fixture } = await setup({
      ...baseUser,
      notifications: [
        { data: 'Đơn đăng ký mới', timestamp: '2026-12-20T08:30:00.000Z' },
        { data: { message: 'Quỹ đã cập nhật' }, timestamp: '2026-12-21T09:00:00.000Z' },
      ],
    });

    const notificationButton = fixture.nativeElement.querySelector(
      'button.layout-topbar-notification',
    ) as HTMLButtonElement;
    expect(
      notificationButton.querySelector('.layout-topbar-notification-dot'),
    ).not.toBeNull();

    notificationButton.click();
    fixture.detectChanges();

    const panel = document.querySelector(
      '.layout-topbar-notifications-panel',
    ) as HTMLElement | null;
    expect(panel).not.toBeNull();
    expect(panel?.textContent).not.toContain('Chưa có thông báo mới');

    const items = Array.from(
      panel?.querySelectorAll('li.layout-topbar-notifications-item') ?? [],
    ) as HTMLElement[];
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('Đơn đăng ký mới');
    expect(items[1].textContent).toContain('Quỹ đã cập nhật');
    expect(items[0].querySelector('time')?.getAttribute('datetime')).toBe(
      '2026-12-20T08:30:00.000Z',
    );
  });

  it('opens the user menu with a single Logout action and calls auth.logout()', async () => {
    const { fixture, fakeAuth } = await setup(baseUser);

    const trigger = fixture.nativeElement.querySelector(
      'button.layout-topbar-user',
    ) as HTMLButtonElement;

    trigger.click();
    fixture.detectChanges();

    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    const menu = document.querySelector('.layout-topbar-user-menu');
    expect(menu).not.toBeNull();
    const items = Array.from(menu!.querySelectorAll('[role="menuitem"]')) as HTMLElement[];
    expect(items).toHaveLength(1);
    expect(items[0].textContent).toContain('Đăng xuất');
    expect(items[0].querySelector('.pi-sign-out')).not.toBeNull();

    (items[0].querySelector('.p-menu-item-content') as HTMLElement).click();

    expect(fakeAuth.logout).toHaveBeenCalledTimes(1);
  });
});
