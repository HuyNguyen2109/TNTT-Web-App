import { Component, inject } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SidebarComponent } from './sidebar.component';
import { LayoutService } from '../layout.service';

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
  let fixture: ComponentFixture<SidebarHostComponent>;
  let layoutService: LayoutService;

  beforeEach(async () => {
    setViewportWidth(600);
    await TestBed.configureTestingModule({
      imports: [SidebarHostComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(SidebarHostComponent);
    fixture.detectChanges();
    layoutService = TestBed.inject(LayoutService);
  });

  afterEach(() => {
    setViewportWidth(1024);
  });

  it('opens the mobile menu when the topbar menu button is clicked', () => {
    const button = fixture.nativeElement.querySelector('.layout-menu-button') as HTMLButtonElement;

    button.click();

    expect(layoutService.mobileMenuActive()).toBe(true);
  });

  it('closes the mobile menu when clicking outside the sidebar', () => {
    const button = fixture.nativeElement.querySelector('.layout-menu-button') as HTMLButtonElement;
    const outside = fixture.nativeElement.querySelector('.outside') as HTMLElement;

    button.click();
    outside.click();

    expect(layoutService.mobileMenuActive()).toBe(false);
  });

  it('toggles the static menu on desktop without affecting the mobile menu', () => {
    setViewportWidth(1280);
    const button = fixture.nativeElement.querySelector('.layout-menu-button') as HTMLButtonElement;

    button.click();

    expect(layoutService.staticMenuDesktopInactive()).toBe(true);
    expect(layoutService.mobileMenuActive()).toBe(false);
  });
});
