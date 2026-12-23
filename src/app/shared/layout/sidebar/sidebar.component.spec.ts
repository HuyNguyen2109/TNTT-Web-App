import { Component, inject } from '@angular/core';
import { NgClass } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SidebarComponent } from './sidebar.component';
import { LayoutService } from '../layout.service';
import { PermissionsService } from '../../../core/services/permissions.service';
import { AppResource } from '../../../core/rbac/role-matrix';

@Component({
  standalone: true,
  imports: [SidebarComponent, NgClass],
  template: `
    <div class="layout-wrapper" [ngClass]="layoutService.containerClass()">
      <div class="layout-topbar">
        <button type="button" class="layout-menu-button" (click)="layoutService.onMenuToggle()">menu</button>
      </div>
      <app-sidebar />
      <div class="outside">outside</div>
    </div>
  `,
})
class SidebarHostComponent {
  readonly layoutService = inject(LayoutService);
}

function setViewportWidth(width: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
}

describe('SidebarComponent', () => {
  let layoutService: LayoutService;
  let can: ReturnType<typeof vi.fn>;

  function createFixture(): ComponentFixture<SidebarHostComponent> {
    const fixture = TestBed.createComponent(SidebarHostComponent);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(async () => {
    setViewportWidth(600);
    can = vi.fn(() => true);
    await TestBed.configureTestingModule({
      imports: [SidebarHostComponent],
      providers: [
        provideRouter([]),
        { provide: PermissionsService, useValue: { can } },
      ],
    }).compileComponents();

    layoutService = TestBed.inject(LayoutService);
  });

  afterEach(() => {
    setViewportWidth(1024);
  });

  it('opens the mobile menu when the topbar menu button is clicked', () => {
    const fixture = createFixture();
    const button = fixture.nativeElement.querySelector('.layout-menu-button') as HTMLButtonElement;

    button.click();

    expect(layoutService.mobileMenuActive()).toBe(true);
  });

  it('closes the mobile menu when clicking outside the sidebar', () => {
    const fixture = createFixture();
    const button = fixture.nativeElement.querySelector('.layout-menu-button') as HTMLButtonElement;
    const outside = fixture.nativeElement.querySelector('.outside') as HTMLElement;

    button.click();
    outside.click();

    expect(layoutService.mobileMenuActive()).toBe(false);
  });

  it('toggles the static menu on desktop without affecting the mobile menu', () => {
    setViewportWidth(1280);
    const fixture = createFixture();
    const button = fixture.nativeElement.querySelector('.layout-menu-button') as HTMLButtonElement;

    button.click();

    expect(layoutService.staticMenuDesktopInactive()).toBe(true);
    expect(layoutService.mobileMenuActive()).toBe(false);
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
    const topbarButton = fixture.nativeElement.querySelector('.layout-menu-button') as HTMLButtonElement;
    const toggle = fixture.nativeElement.querySelector('.layout-sidebar-toggle') as HTMLButtonElement;

    topbarButton.click();
    fixture.detectChanges();
    expect(layoutService.mobileMenuActive()).toBe(true);

    toggle.click();
    fixture.detectChanges();
    expect(layoutService.mobileMenuActive()).toBe(false);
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
});
