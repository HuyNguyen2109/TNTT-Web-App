import { TestBed } from '@angular/core/testing';
import { LayoutService } from './layout.service';

function setViewportWidth(width: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
}

describe('LayoutService', () => {
  let service: LayoutService;

  beforeEach(() => {
    setViewportWidth(1280);
    service = TestBed.inject(LayoutService);
  });

  afterEach(() => {
    setViewportWidth(1024);
  });

  it('models desktop collapse as layout-static-inactive while staying in static mode', () => {
    expect(service.containerClass()['layout-static']).toBe(true);
    expect(service.containerClass()['layout-static-inactive']).toBe(false);

    service.onMenuToggle();

    expect(service.staticMenuDesktopInactive()).toBe(true);
    expect(service.menuMode()).toBe('static');
    expect(service.containerClass()['layout-static']).toBe(true);
    expect(service.containerClass()['layout-static-inactive']).toBe(true);
    expect(service.mobileMenuActive()).toBe(false);
    expect(service.overlayMenuActive()).toBe(false);

    service.onMenuToggle();

    expect(service.staticMenuDesktopInactive()).toBe(false);
    expect(service.containerClass()['layout-static-inactive']).toBe(false);
  });

  it('toggles the mobile menu below the desktop breakpoint without collapsing the static sidebar', () => {
    setViewportWidth(600);

    service.onMenuToggle();

    expect(service.mobileMenuActive()).toBe(true);
    expect(service.containerClass()['layout-mobile-active']).toBe(true);
    expect(service.staticMenuDesktopInactive()).toBe(false);
    expect(service.containerClass()['layout-static-inactive']).toBe(false);

    service.hideMobileMenu();

    expect(service.mobileMenuActive()).toBe(false);
  });
});
