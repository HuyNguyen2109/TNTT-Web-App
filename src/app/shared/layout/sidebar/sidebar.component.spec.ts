import { Component, inject } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SidebarComponent } from './sidebar.component';
import { LayoutService } from '../layout.service';
import { PermissionsService } from '../../../core/services/permissions.service';
import { AppResource } from '../../../core/rbac/role-matrix';

@Component({
  standalone: true,
  imports: [SidebarComponent],
  template: `
    <div class="layout-topbar">
      <button type="button" class="layout-menu-button" (click)="layoutService.onMenuToggle()">menu</button>
    </div>
    <app-sidebar />
    <div class="outside">outside</div>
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
    expect(can).toHaveBeenCalledWith('events', 'view');
    expect(can).toHaveBeenCalledWith('documents', 'view');
  });
});
