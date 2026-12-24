import { Component, computed, inject, signal } from '@angular/core';
import { NgClass } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { SidebarComponent } from './sidebar.component';
import { LayoutService } from '../layout.service';
import { PermissionsService } from '../../../core/services/permissions.service';
import { AuthService } from '../../../core/services/auth.service';
import { User } from '../../../core/models/user.model';
import { AppResource } from '../../../core/rbac/role-matrix';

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

function createFakeAuth(initialUser: User | null = baseUser) {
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

@Component({
  standalone: true,
  imports: [SidebarComponent, NgClass],
  template: `
    <div class="layout-wrapper" [ngClass]="layoutService.containerClass()">
      <app-sidebar />
      <div class="outside">outside</div>
    </div>
  `,
})
class SidebarHostComponent {
  readonly layoutService = inject(LayoutService);
}

@Component({
  standalone: true,
  template: '',
})
class SidebarTestPageComponent {}

const SIDEBAR_TEST_ROUTES = [
  'dashboard',
  'children',
  'members',
  'funds',
  'classes',
  'events',
  'documents',
].map(path => ({ path, component: SidebarTestPageComponent }));

function setViewportWidth(width: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
}

describe('SidebarComponent', () => {
  let layoutService: LayoutService;
  let can: ReturnType<typeof vi.fn>;
  let fakeAuth: ReturnType<typeof createFakeAuth>;
  let messageService: MessageService;

  function createFixture(): ComponentFixture<SidebarHostComponent> {
    const fixture = TestBed.createComponent(SidebarHostComponent);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(async () => {
    setViewportWidth(600);
    can = vi.fn(() => true);
    fakeAuth = createFakeAuth();
    await TestBed.configureTestingModule({
      imports: [SidebarHostComponent],
      providers: [
        provideRouter(SIDEBAR_TEST_ROUTES),
        provideTranslateService(),
        MessageService,
        { provide: PermissionsService, useValue: { can } },
        { provide: AuthService, useValue: fakeAuth },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('vi', {
      NAV: {
        BRAND: 'Xứ Đoàn',
        DASHBOARD: 'Thông tin chung',
        CHILDREN: 'Thiếu Nhi',
        MEMBERS: 'Giáo Lý Viên',
        FUNDS: 'Quỹ',
        CLASSES: 'Lớp',
        EVENTS: 'Sự kiện',
        DOCUMENTS: 'Tài liệu',
        FEEDBACK: 'Góp ý',
        FEEDBACK_TOAST: 'Tính năng góp ý đang được phát triển',
        USER_MENU: 'Menu tài khoản',
        USER_MENU_FOR: 'Menu tài khoản của {{name}}',
        EXPAND_SIDEBAR: 'Mở rộng thanh điều hướng',
        COLLAPSE_SIDEBAR: 'Thu gọn thanh điều hướng',
        MAIN_NAVIGATION: 'Điều hướng chính',
        LOGOUT: 'Đăng xuất',
        SECTION_DASHBOARD: 'Dashboard',
        SECTION_INTERNAL: 'Nội bộ',
      },
      AUTH: { USER_PLACEHOLDER: 'Người dùng' },
    });
    translate.use('vi');

    layoutService = TestBed.inject(LayoutService);
    messageService = TestBed.inject(MessageService);
  });

  afterEach(() => {
    setViewportWidth(1024);
    document.querySelectorAll('.layout-sidebar-user-menu').forEach(node => node.remove());
  });

  it('shows a compact rail on mobile and expands the drawer from the in-sidebar toggle', () => {
    const fixture = createFixture();
    const wrapper = fixture.nativeElement.querySelector('.layout-wrapper') as HTMLElement;
    const sidebar = fixture.nativeElement.querySelector('.layout-sidebar') as HTMLElement;
    const toggle = fixture.nativeElement.querySelector('.layout-sidebar-toggle') as HTMLButtonElement;

    expect(layoutService.mobileMenuActive()).toBe(false);
    expect(layoutService.staticMenuDesktopInactive()).toBe(false);
    expect(sidebar.classList.contains('layout-sidebar-collapsed')).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('Mở rộng thanh điều hướng');
    expect(toggle.querySelector('i')?.classList.contains('pi-angle-right')).toBe(true);

    toggle.click();
    fixture.detectChanges();

    expect(layoutService.mobileMenuActive()).toBe(true);
    expect(layoutService.staticMenuDesktopInactive()).toBe(false);
    expect(wrapper.classList.contains('layout-mobile-active')).toBe(true);
    expect(sidebar.classList.contains('layout-sidebar-collapsed')).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toBe('Thu gọn thanh điều hướng');
    expect(toggle.querySelector('i')?.classList.contains('pi-angle-left')).toBe(true);
  });

  it('closes the mobile drawer when clicking outside the sidebar', () => {
    const fixture = createFixture();
    const wrapper = fixture.nativeElement.querySelector('.layout-wrapper') as HTMLElement;
    const toggle = fixture.nativeElement.querySelector('.layout-sidebar-toggle') as HTMLButtonElement;
    const outside = fixture.nativeElement.querySelector('.outside') as HTMLElement;

    toggle.click();
    fixture.detectChanges();
    expect(layoutService.mobileMenuActive()).toBe(true);

    outside.click();
    fixture.detectChanges();

    expect(layoutService.mobileMenuActive()).toBe(false);
    expect(wrapper.classList.contains('layout-mobile-active')).toBe(false);
  });

  it('toggles the static menu on desktop without affecting the mobile menu', () => {
    setViewportWidth(1280);
    const fixture = createFixture();
    const wrapper = fixture.nativeElement.querySelector('.layout-wrapper') as HTMLElement;
    const sidebar = fixture.nativeElement.querySelector('.layout-sidebar') as HTMLElement;
    const toggle = fixture.nativeElement.querySelector('.layout-sidebar-toggle') as HTMLButtonElement;

    toggle.click();
    fixture.detectChanges();

    expect(layoutService.staticMenuDesktopInactive()).toBe(true);
    expect(layoutService.mobileMenuActive()).toBe(false);
    expect(wrapper.classList.contains('layout-static-inactive')).toBe(true);
    expect(sidebar.classList.contains('layout-sidebar-collapsed')).toBe(true);
  });

  it('collapses the desktop sidebar into a rail and expands it from the in-sidebar toggle', () => {
    setViewportWidth(1280);
    const fixture = createFixture();
    const wrapper = fixture.nativeElement.querySelector('.layout-wrapper') as HTMLElement;
    const sidebar = fixture.nativeElement.querySelector('.layout-sidebar') as HTMLElement;
    const toggle = fixture.nativeElement.querySelector('.layout-sidebar-toggle') as HTMLButtonElement;

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toBe('Thu gọn thanh điều hướng');
    expect(wrapper.classList.contains('layout-static')).toBe(true);
    expect(wrapper.classList.contains('layout-static-inactive')).toBe(false);
    expect(sidebar.classList.contains('layout-sidebar-collapsed')).toBe(false);

    toggle.click();
    fixture.detectChanges();

    expect(layoutService.staticMenuDesktopInactive()).toBe(true);
    expect(layoutService.mobileMenuActive()).toBe(false);
    expect(wrapper.classList.contains('layout-static')).toBe(true);
    expect(wrapper.classList.contains('layout-static-inactive')).toBe(true);
    expect(sidebar.classList.contains('layout-sidebar-collapsed')).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('Mở rộng thanh điều hướng');
    expect(toggle.querySelector('i')?.classList.contains('pi-angle-right')).toBe(true);

    toggle.click();
    fixture.detectChanges();

    expect(layoutService.staticMenuDesktopInactive()).toBe(false);
    expect(wrapper.classList.contains('layout-static-inactive')).toBe(false);
    expect(sidebar.classList.contains('layout-sidebar-collapsed')).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toBe('Thu gọn thanh điều hướng');
    expect(toggle.querySelector('i')?.classList.contains('pi-angle-left')).toBe(true);
  });

  it('closes the mobile drawer from the in-sidebar toggle', () => {
    const fixture = createFixture();
    const toggle = fixture.nativeElement.querySelector('.layout-sidebar-toggle') as HTMLButtonElement;

    toggle.click();
    fixture.detectChanges();
    expect(layoutService.mobileMenuActive()).toBe(true);

    toggle.click();
    fixture.detectChanges();
    expect(layoutService.mobileMenuActive()).toBe(false);
  });

  it('clears the mobile drawer when resizing above the breakpoint and allows desktop rail collapse', () => {
    setViewportWidth(600);
    const fixture = createFixture();
    const wrapper = fixture.nativeElement.querySelector('.layout-wrapper') as HTMLElement;
    const sidebar = fixture.nativeElement.querySelector('.layout-sidebar') as HTMLElement;
    const toggle = fixture.nativeElement.querySelector('.layout-sidebar-toggle') as HTMLButtonElement;

    toggle.click();
    fixture.detectChanges();
    expect(layoutService.mobileMenuActive()).toBe(true);
    expect(wrapper.classList.contains('layout-mobile-active')).toBe(true);
    expect(sidebar.classList.contains('layout-sidebar-collapsed')).toBe(false);

    setViewportWidth(1280);
    window.dispatchEvent(new Event('resize'));
    fixture.detectChanges();

    expect(layoutService.mobileMenuActive()).toBe(false);
    expect(layoutService.overlayMenuActive()).toBe(false);
    expect(wrapper.classList.contains('layout-mobile-active')).toBe(false);
    expect(sidebar.classList.contains('layout-sidebar-collapsed')).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    toggle.click();
    fixture.detectChanges();

    expect(layoutService.staticMenuDesktopInactive()).toBe(true);
    expect(wrapper.classList.contains('layout-static-inactive')).toBe(true);
    expect(sidebar.classList.contains('layout-sidebar-collapsed')).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('does not clear menu state when resizing on desktop with menus already closed', () => {
    setViewportWidth(1280);
    const fixture = createFixture();
    const hideMobileMenuSpy = vi.spyOn(layoutService, 'hideMobileMenu');

    setViewportWidth(1440);
    window.dispatchEvent(new Event('resize'));
    fixture.detectChanges();

    expect(hideMobileMenuSpy).not.toHaveBeenCalled();
  });

  it('groups General Info under Dashboard and all other items under Internal as sub-items', () => {
    setViewportWidth(1280);
    const fixture = createFixture();
    const sections = Array.from(
      fixture.nativeElement.querySelectorAll('.layout-nav-section'),
    ) as HTMLElement[];

    expect(sections).toHaveLength(2);
    expect(
      sections.map(section =>
        section.querySelector('.layout-nav-section-heading')?.textContent?.trim(),
      ),
    ).toEqual(['Dashboard', 'Nội bộ']);

    const [dashboard, internal] = sections;
    const dashboardLinks = Array.from(
      dashboard.querySelectorAll('a.layout-menuitem-link'),
    ) as HTMLAnchorElement[];
    expect(dashboardLinks.map(link => link.getAttribute('href'))).toEqual(['/dashboard']);
    expect(dashboard.querySelector('.layout-menu-sublist')).toBeNull();

    const internalList = internal.querySelector('ul.layout-menu-sublist') as HTMLElement | null;
    expect(internalList).not.toBeNull();
    const internalLinks = Array.from(
      internalList!.querySelectorAll('a.layout-menuitem-link'),
    ) as HTMLAnchorElement[];
    expect(internalLinks.map(link => link.getAttribute('href'))).toEqual([
      '/children',
      '/members',
      '/funds',
      '/classes',
      '/events',
      '/documents',
    ]);
    expect(internalList!.querySelectorAll('li.layout-menuitem')).toHaveLength(6);
  });

  it('hides section headings in the collapsed rail while keeping every item accessible', () => {
    const fixture = createFixture();
    const sidebar = fixture.nativeElement.querySelector('.layout-sidebar') as HTMLElement;
    const links = Array.from(
      fixture.nativeElement.querySelectorAll('a.layout-menuitem-link'),
    ) as HTMLAnchorElement[];

    expect(sidebar.classList.contains('layout-sidebar-collapsed')).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('.layout-nav-section-heading')).toHaveLength(0);
    expect(fixture.nativeElement.querySelectorAll('.layout-nav-section')).toHaveLength(2);
    expect(links.map(link => link.getAttribute('href'))).toEqual([
      '/dashboard',
      '/children',
      '/members',
      '/funds',
      '/classes',
      '/events',
      '/documents',
    ]);
    expect(links.every(link => Boolean(link.getAttribute('aria-label')))).toBe(true);
  });

  it('renders only navigation items the current role can view', () => {
    can.mockImplementation((resource: AppResource) => resource !== 'events');

    const fixture = createFixture();
    const links = Array.from(
      fixture.nativeElement.querySelectorAll('a.layout-menuitem-link'),
    ) as HTMLAnchorElement[];
    const hrefs = links.map(link => link.getAttribute('href'));

    expect(links).toHaveLength(6);
    expect(hrefs).toContain('/dashboard');
    expect(hrefs).toContain('/documents');
    expect(hrefs).not.toContain('/events');
    expect(links.every(link => Boolean(link.getAttribute('aria-label')))).toBe(true);
    expect(can).toHaveBeenCalledWith('events', 'view');
    expect(can).toHaveBeenCalledWith('documents', 'view');
  });

  it('navigates to every Internal route when its sidebar link is clicked', async () => {
    setViewportWidth(1280);
    const fixture = createFixture();
    const router = TestBed.inject(Router);
    const internalRoutes: [string, string][] = [
      ['Thiếu Nhi', '/children'],
      ['Giáo Lý Viên', '/members'],
      ['Quỹ', '/funds'],
      ['Lớp', '/classes'],
      ['Sự kiện', '/events'],
      ['Tài liệu', '/documents'],
    ];

    for (const [label, path] of internalRoutes) {
      const link = fixture.nativeElement.querySelector(
        `a.layout-menuitem-link[aria-label="${label}"]`,
      ) as HTMLAnchorElement | null;
      expect(link).not.toBeNull();
      expect(link?.getAttribute('href')).toBe(path);

      link?.click();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(router.url).toBe(path);
    }
  });

  it('exposes translated navigation and toggle accessible labels', () => {
    setViewportWidth(1280);
    const fixture = createFixture();
    const nav = fixture.nativeElement.querySelector('nav#layout-menu') as HTMLElement | null;
    const toggle = fixture.nativeElement.querySelector('.layout-sidebar-toggle') as HTMLButtonElement;

    expect(nav?.getAttribute('aria-label')).toBe('Điều hướng chính');
    expect(toggle.getAttribute('aria-label')).toBe('Thu gọn thanh điều hướng');
  });

  it('omits the Dashboard section when the current role cannot view dashboard', () => {
    setViewportWidth(1280);
    can.mockImplementation((resource: AppResource) => resource !== 'dashboard');

    const fixture = createFixture();
    const sections = Array.from(
      fixture.nativeElement.querySelectorAll('.layout-nav-section'),
    ) as HTMLElement[];
    const links = Array.from(
      fixture.nativeElement.querySelectorAll('a.layout-menuitem-link'),
    ) as HTMLAnchorElement[];

    expect(sections).toHaveLength(1);
    expect(
      sections[0].querySelector('.layout-nav-section-heading')?.textContent?.trim(),
    ).toBe('Nội bộ');
    expect(sections[0].querySelectorAll('a.layout-menuitem-link')).toHaveLength(6);
    expect(links.some(link => link.getAttribute('href') === '/dashboard')).toBe(false);
    expect(can).toHaveBeenCalledWith('dashboard', 'view');
  });

  it('applies the active route class only to the active Internal sub-item', async () => {
    setViewportWidth(1280);
    const fixture = createFixture();
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/members');
    fixture.detectChanges();

    const activeLinks = Array.from(
      fixture.nativeElement.querySelectorAll('a.layout-menuitem-link.active-route'),
    ) as HTMLAnchorElement[];
    expect(activeLinks.map(link => link.getAttribute('href'))).toEqual(['/members']);
  });

  it('renders the app brand at the top of the sidebar as a dashboard link', () => {
    const fixture = createFixture();
    const brand = fixture.nativeElement.querySelector('.layout-sidebar-brand') as HTMLAnchorElement;

    expect(brand).not.toBeNull();
    expect(brand.getAttribute('href')).toBe('/dashboard');
    expect(brand.getAttribute('aria-label')).toBe('Xứ Đoàn');
    expect(brand.querySelector('.layout-sidebar-brand-mark .pi-star-fill')).not.toBeNull();
    expect(brand.querySelector('.layout-sidebar-brand-text')?.textContent?.trim()).toBe('Xứ Đoàn');
  });

  it('shows an info toast when the feedback control is clicked', () => {
    const addSpy = vi.spyOn(messageService, 'add');
    const fixture = createFixture();
    const feedback = fixture.nativeElement.querySelector(
      '.layout-sidebar-feedback',
    ) as HTMLButtonElement;

    expect(feedback).not.toBeNull();
    expect(feedback.tagName).toBe('BUTTON');
    expect(feedback.getAttribute('aria-label')).toBe('Góp ý');
    expect(feedback.textContent).toContain('Góp ý');
    expect(feedback.querySelector('.pi-comment')).not.toBeNull();

    feedback.click();

    expect(addSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'info',
        summary: 'Góp ý',
        detail: 'Tính năng góp ý đang được phát triển',
      }),
    );
  });

  it('shows the signed-in user profile with initials and chevron', () => {
    const fixture = createFixture();
    const trigger = fixture.nativeElement.querySelector(
      '.layout-sidebar-user',
    ) as HTMLButtonElement;

    expect(trigger).not.toBeNull();
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('aria-label')).toBe('Menu tài khoản của Maria Giao Ly');
    expect(trigger.querySelector('.p-avatar-label')?.textContent?.trim()).toBe('ML');
    expect(trigger.querySelector('.layout-sidebar-user-name')?.textContent?.trim()).toBe(
      'Maria Giao Ly',
    );
    expect(trigger.querySelector('.layout-sidebar-user-chevron')).not.toBeNull();
  });

  it('uses the avatar image when the user has one', () => {
    fakeAuth.currentUser.set({
      ...baseUser,
      avatarLocation: 'https://example.com/avatar.png',
    });
    const fixture = createFixture();
    const avatarImage = fixture.nativeElement.querySelector(
      '.layout-sidebar-avatar img',
    ) as HTMLImageElement | null;

    expect(avatarImage).not.toBeNull();
    expect(avatarImage?.getAttribute('src')).toBe('https://example.com/avatar.png');
  });

  it('opens the user menu and logs out from its only action', () => {
    const fixture = createFixture();
    const trigger = fixture.nativeElement.querySelector(
      '.layout-sidebar-user',
    ) as HTMLButtonElement;

    trigger.click();
    fixture.detectChanges();

    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    const menu = document.querySelector('.layout-sidebar-user-menu');
    expect(menu).not.toBeNull();
    const items = Array.from(menu!.querySelectorAll('[role="menuitem"]')) as HTMLElement[];
    expect(items).toHaveLength(1);
    expect(items[0].textContent).toContain('Đăng xuất');
    expect(items[0].querySelector('.pi-sign-out')).not.toBeNull();

    (items[0].querySelector('.p-menu-item-content') as HTMLElement).click();

    expect(fakeAuth.logout).toHaveBeenCalledTimes(1);
  });
});
