import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { ShellComponent } from './shell.component';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { TopbarComponent } from '../topbar/topbar.component';
import { LayoutService } from '../layout.service';
import { MessageService } from 'primeng/api';
import { PermissionsService } from '../../../core/services/permissions.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  template: '',
})
class MockSidebarComponent {}

@Component({
  selector: 'app-topbar',
  standalone: true,
  template: '',
})
class MockTopbarComponent {}

@Component({
  standalone: true,
  template: '<div>Trang thử nghiệm</div>',
})
class DummyPageComponent {}

describe('ShellComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShellComponent, DummyPageComponent],
      providers: [
        MessageService,
        provideTranslateService(),
        { provide: PermissionsService, useValue: { can: () => true } },
        provideRouter([
          {
            path: 'dashboard',
            component: DummyPageComponent,
            data: { breadcrumb: 'NAV.DASHBOARD' },
          },
          {
            path: 'members',
            component: DummyPageComponent,
            data: { breadcrumb: 'NAV.MEMBERS' },
          },
        ]),
      ],
    })
      .overrideComponent(ShellComponent, {
        remove: {
          imports: [SidebarComponent, TopbarComponent],
        },
        add: {
          imports: [MockSidebarComponent, MockTopbarComponent],
        },
      })
      .compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('vi', {
      NAV: { DASHBOARD: 'Thông tin chung', MEMBERS: 'Giáo Lý Viên', BREADCRUMB: 'Đường dẫn' },
    });
    translate.use('vi');
  });

  it('renders the Sakai layout wrapper with a mask', () => {
    const fixture = TestBed.createComponent(ShellComponent);

    fixture.detectChanges();

    const wrapper = fixture.nativeElement.querySelector('.layout-wrapper') as HTMLDivElement | null;
    const mask = fixture.nativeElement.querySelector('.layout-mask');

    expect(wrapper).not.toBeNull();
    expect(wrapper?.classList.contains('layout-static')).toBe(true);
    expect(mask).not.toBeNull();
  });

  it('hides the mobile menu when the layout mask is clicked', () => {
    const fixture = TestBed.createComponent(ShellComponent);
    const layoutService = TestBed.inject(LayoutService);
    const hideMobileMenuSpy = vi.spyOn(layoutService, 'hideMobileMenu');

    fixture.detectChanges();

    const mask = fixture.nativeElement.querySelector('.layout-mask') as HTMLDivElement | null;
    mask?.click();

    expect(hideMobileMenuSpy).toHaveBeenCalled();
  });

  it('hides the mobile menu and tracks the active path after navigation', async () => {
    const fixture = TestBed.createComponent(ShellComponent);
    const router = TestBed.inject(Router);
    const layoutService = TestBed.inject(LayoutService);
    const hideMobileMenuSpy = vi.spyOn(layoutService, 'hideMobileMenu');
    const setActivePathSpy = vi.spyOn(layoutService, 'setActivePath');

    fixture.detectChanges();
    await router.navigateByUrl('/members');
    fixture.detectChanges();

    expect(hideMobileMenuSpy).toHaveBeenCalled();
    expect(setActivePathSpy).toHaveBeenCalledWith('/members');
  });

  it('renders the breadcrumb at the top of the main content above the routed page', async () => {
    const fixture = TestBed.createComponent(ShellComponent);
    const router = TestBed.inject(Router);

    fixture.detectChanges();
    await router.navigateByUrl('/members');
    fixture.detectChanges();

    const container = fixture.nativeElement.querySelector(
      '.layout-main-container',
    ) as HTMLElement;
    const breadcrumb = container.querySelector(':scope > app-breadcrumb') as HTMLElement | null;
    const main = container.querySelector(':scope > .layout-main') as HTMLElement | null;
    const outlet = main?.querySelector('router-outlet') as HTMLElement | null;

    expect(breadcrumb).not.toBeNull();
    expect(main).not.toBeNull();
    expect(outlet).not.toBeNull();
    expect(breadcrumb?.nextElementSibling).toBe(main);

    const labels = Array.from(breadcrumb!.querySelectorAll('.breadcrumb-label')).map(el =>
      el.textContent?.trim(),
    );
    expect(labels).toEqual(['Thông tin chung', 'Giáo Lý Viên']);
    expect(
      (breadcrumb!.querySelector('a.breadcrumb-link') as HTMLAnchorElement | null)?.getAttribute(
        'href',
      ),
    ).toBe('/dashboard');
  });
});
