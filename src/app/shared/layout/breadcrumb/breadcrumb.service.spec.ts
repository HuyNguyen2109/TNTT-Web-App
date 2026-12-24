import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  Router,
  Routes,
  withDisabledInitialNavigation,
} from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { BreadcrumbService } from './breadcrumb.service';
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
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        data: { breadcrumb: 'NAV.DASHBOARD' },
        children: [{ path: '', component: DummyPageComponent }],
      },
      {
        path: 'members',
        data: { breadcrumb: 'NAV.MEMBERS' },
        loadChildren: () =>
          Promise.resolve([{ path: '', component: DummyPageComponent }]),
      },
      {
        path: 'events',
        data: { breadcrumb: 'NAV.EVENTS' },
        children: [
          {
            path: 'new',
            data: { breadcrumb: 'EVENTS.ADD_NEW' },
            component: DummyPageComponent,
          },
        ],
      },
      {
        path: 'funds',
        data: { breadcrumb: 'NAV.FUNDS', icon: 'pi pi-wallet' },
        children: [{ path: '', component: DummyPageComponent }],
      },
      { path: 'events', component: DummyPageComponent, data: { breadcrumb: 'NAV.EVENTS' } },
      { path: 'children', component: DummyPageComponent },
      { path: 'plain', component: DummyPageComponent },
    ],
  },
];

const VI_TRANSLATIONS = {
  NAV: {
    DASHBOARD: 'Thông tin chung',
    CHILDREN: 'Thiếu Nhi',
    MEMBERS: 'Giáo Lý Viên',
    EVENTS: 'Sự kiện',
    FUNDS: 'Quỹ',
  },
  EVENTS: {
    ADD_NEW: 'Thêm sự kiện',
  },
};

const EN_TRANSLATIONS = {
  NAV: {
    DASHBOARD: 'Dashboard',
    CHILDREN: 'Children',
    MEMBERS: 'Members',
    EVENTS: 'Events',
    FUNDS: 'Funds',
  },
  EVENTS: {
    ADD_NEW: 'Add event',
  },
};

describe('BreadcrumbService', () => {
  let router: Router;
  let translate: TranslateService;
  let can: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    can = vi.fn(() => true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withDisabledInitialNavigation()),
        provideTranslateService(),
        { provide: PermissionsService, useValue: { can } },
      ],
    });

    router = TestBed.inject(Router);
    translate = TestBed.inject(TranslateService);
    translate.setTranslation('vi', VI_TRANSLATIONS);
    translate.setTranslation('en', EN_TRANSLATIONS);
    translate.use('vi');
  });

  it('initializes from the active route when first created', async () => {
    await router.navigateByUrl('/dashboard');

    const service = TestBed.inject(BreadcrumbService);

    expect(service.breadcrumbs()).toEqual([{ label: 'Thông tin chung' }]);
  });

  it('updates crumbs when navigating from the dashboard to another page', async () => {
    const service = TestBed.inject(BreadcrumbService);

    await router.navigateByUrl('/dashboard');
    expect(service.breadcrumbs()).toEqual([{ label: 'Thông tin chung' }]);

    await router.navigateByUrl('/members');
    expect(service.breadcrumbs()).toEqual([
      { label: 'Thông tin chung', routerLink: '/dashboard' },
      { label: 'Giáo Lý Viên' },
    ]);
  });

  it('builds linked parent crumbs from nested route data', async () => {
    const service = TestBed.inject(BreadcrumbService);

    await router.navigateByUrl('/events/new');

    expect(service.breadcrumbs()).toEqual([
      { label: 'Thông tin chung', routerLink: '/dashboard' },
      { label: 'Sự kiện', routerLink: '/events' },
      { label: 'Thêm sự kiện' },
    ]);
  });

  it('includes configured icon metadata on a crumb', async () => {
    const service = TestBed.inject(BreadcrumbService);

    await router.navigateByUrl('/funds');

    expect(service.breadcrumbs()).toEqual([
      { label: 'Thông tin chung', routerLink: '/dashboard' },
      { label: 'Quỹ', icon: 'pi pi-wallet' },
    ]);
  });

  it('re-resolves labels when the active language changes', async () => {
    const service = TestBed.inject(BreadcrumbService);

    await router.navigateByUrl('/events/new');
    translate.use('en');

    expect(service.breadcrumbs()).toEqual([
      { label: 'Dashboard', routerLink: '/dashboard' },
      { label: 'Events', routerLink: '/events' },
      { label: 'Add event' },
    ]);
  });

  it('stays empty for routes without breadcrumb data', async () => {
    const service = TestBed.inject(BreadcrumbService);

    await router.navigateByUrl('/plain');

    expect(service.breadcrumbs()).toEqual([]);
  });

  it('falls back to a known route label when route data is missing', async () => {
    const service = TestBed.inject(BreadcrumbService);

    await router.navigateByUrl('/children');

    expect(service.breadcrumbs()).toEqual([
      { label: 'Thông tin chung', routerLink: '/dashboard' },
      { label: 'Thiếu Nhi' },
    ]);
  });

  it('omits the dashboard root crumb when the current role cannot view the dashboard', async () => {
    can.mockImplementation(
      (resource: string, action: string) => !(resource === 'dashboard' && action === 'view'),
    );
    const service = TestBed.inject(BreadcrumbService);

    await router.navigateByUrl('/members');

    expect(can).toHaveBeenCalledWith('dashboard', 'view');
    expect(service.breadcrumbs()).toEqual([{ label: 'Giáo Lý Viên' }]);
  });

  it('keeps the dashboard root crumb when the current role can view the dashboard', async () => {
    const service = TestBed.inject(BreadcrumbService);

    await router.navigateByUrl('/members');

    expect(can).toHaveBeenCalledWith('dashboard', 'view');
    expect(service.breadcrumbs()).toEqual([
      { label: 'Thông tin chung', routerLink: '/dashboard' },
      { label: 'Giáo Lý Viên' },
    ]);
  });
});
