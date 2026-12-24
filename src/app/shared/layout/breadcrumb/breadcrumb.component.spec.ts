import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  Router,
  Routes,
  withDisabledInitialNavigation,
} from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { BreadcrumbComponent } from './breadcrumb.component';
import { PermissionsService } from '../../../core/services/permissions.service';

@Component({
  standalone: true,
  template: '',
})
class DummyPageComponent {}

const routes: Routes = [
  {
    path: '',
    children: [
      {
        path: 'dashboard',
        data: { breadcrumb: 'NAV.DASHBOARD' },
        children: [{ path: '', component: DummyPageComponent }],
      },
      {
        path: 'members',
        data: { breadcrumb: 'NAV.MEMBERS' },
        children: [{ path: '', component: DummyPageComponent }],
      },
      {
        path: 'funds',
        data: { breadcrumb: 'NAV.FUNDS', icon: 'pi pi-wallet' },
        children: [{ path: '', component: DummyPageComponent }],
      },
    ],
  },
];

const VI_TRANSLATIONS = {
  NAV: {
    DASHBOARD: 'Thông tin chung',
    MEMBERS: 'Giáo Lý Viên',
    FUNDS: 'Quỹ',
    BREADCRUMB: 'Đường dẫn',
  },
};

function getItems(fixture: { nativeElement: HTMLElement }): HTMLElement[] {
  return Array.from(
    fixture.nativeElement.querySelectorAll('li.breadcrumb-item'),
  ) as HTMLElement[];
}

function getLabels(fixture: { nativeElement: HTMLElement }): (string | undefined)[] {
  return getItems(fixture).map(
    item => item.querySelector('.breadcrumb-label')?.textContent?.trim(),
  );
}

describe('BreadcrumbComponent', () => {
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [BreadcrumbComponent],
      providers: [
        provideRouter(routes, withDisabledInitialNavigation()),
        provideTranslateService(),
        { provide: PermissionsService, useValue: { can: () => true } },
      ],
    });

    router = TestBed.inject(Router);
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('vi', VI_TRANSLATIONS);
    translate.use('vi');
  });

  it('renders the current dashboard crumb without a link or panel styling classes', async () => {
    await router.navigateByUrl('/dashboard');
    const fixture = TestBed.createComponent(BreadcrumbComponent);
    fixture.detectChanges();

    const nav = fixture.nativeElement.querySelector(
      'nav[aria-label="Đường dẫn"]',
    ) as HTMLElement | null;
    expect(nav).not.toBeNull();
    expect(nav?.className).toBe('breadcrumb');
    expect(nav?.classList.contains('p-breadcrumb')).toBe(false);
    expect(nav?.querySelector('.p-breadcrumb')).toBeNull();
    expect(nav?.getAttribute('style')).toBeNull();

    const classes = Array.from(nav?.classList ?? []);
    expect(
      classes.some(className =>
        /^(bg-|shadow|border|surface)/.test(className),
      ),
    ).toBe(false);

    const items = getItems(fixture);
    expect(items).toHaveLength(1);
    expect(getLabels(fixture)).toEqual(['Thông tin chung']);
    expect(items[0].querySelector('a')).toBeNull();
    expect(
      items[0].querySelector('.breadcrumb-current')?.getAttribute('aria-current'),
    ).toBe('page');
  });

  it('renders linked and current crumbs with a muted separator and updates on navigation', async () => {
    await router.navigateByUrl('/dashboard');
    const fixture = TestBed.createComponent(BreadcrumbComponent);
    fixture.detectChanges();

    await router.navigateByUrl('/members');
    fixture.detectChanges();

    const items = getItems(fixture);
    expect(items).toHaveLength(2);
    expect(getLabels(fixture)).toEqual(['Thông tin chung', 'Giáo Lý Viên']);

    const link = items[0].querySelector('a.breadcrumb-link') as HTMLAnchorElement | null;
    expect(link).not.toBeNull();
    expect(link?.getAttribute('href')).toBe('/dashboard');
    expect(items[0].querySelector('.breadcrumb-separator')).toBeNull();

    expect(items[1].querySelector('a')).toBeNull();
    expect(items[1].querySelector('.breadcrumb-current')?.getAttribute('aria-current')).toBe(
      'page',
    );
    expect(
      items[1].querySelector('.breadcrumb-separator')?.getAttribute('aria-hidden'),
    ).toBe('true');
  });

  it('renders a configured crumb icon', async () => {
    await router.navigateByUrl('/funds');
    const fixture = TestBed.createComponent(BreadcrumbComponent);
    fixture.detectChanges();

    const icon = fixture.nativeElement.querySelector(
      '.breadcrumb-current i.pi-wallet',
    ) as HTMLElement | null;
    expect(icon).not.toBeNull();
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
  });
});
