import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ActivatedRouteSnapshot,
  Data,
  NavigationEnd,
  Router,
} from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { merge } from 'rxjs';
import { filter } from 'rxjs/operators';
import { PermissionsService } from '../../../core/services/permissions.service';

export interface BreadcrumbItem {
  label: string;
  routerLink?: string;
  icon?: string;
}

interface BreadcrumbDefinition {
  labelKey: string;
  routerLink?: string;
  icon?: string;
}

const DASHBOARD_PATH = '/dashboard';
const DASHBOARD_LABEL_KEY = 'NAV.DASHBOARD';

// Fallback labels guarantee the breadcrumb renders even if a lazy route is
// temporarily missing its `data.breadcrumb` metadata.
const ROUTE_LABEL_KEYS: Readonly<Record<string, string>> = {
  dashboard: 'NAV.DASHBOARD',
  children: 'NAV.CHILDREN',
  members: 'NAV.MEMBERS',
  funds: 'NAV.FUNDS',
  classes: 'NAV.CLASSES',
  events: 'NAV.EVENTS',
  documents: 'NAV.DOCUMENTS',
};

@Injectable({ providedIn: 'root' })
export class BreadcrumbService {
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly permissions = inject(PermissionsService);

  private readonly definitions = signal<readonly BreadcrumbDefinition[]>([]);
  private readonly translationVersion = signal(0);

  readonly breadcrumbs = computed<readonly BreadcrumbItem[]>(() => {
    this.translationVersion();
    return this.definitions().map<BreadcrumbItem>(({ labelKey, routerLink, icon }) => ({
      label: String(this.translate.instant(labelKey)),
      ...(routerLink ? { routerLink } : {}),
      ...(icon ? { icon } : {}),
    }));
  });

  constructor() {
    this.updateFromRouter();

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.updateFromRouter());

    merge(
      this.translate.onLangChange,
      this.translate.onTranslationChange,
      this.translate.onDefaultLangChange,
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() =>
        this.translationVersion.update(version => version + 1),
      );
  }

  private updateFromRouter(): void {
    const snapshot = this.router.routerState.snapshot;
    const isDashboard = this.isDashboardPath(snapshot.url);
    const routeCrumbs = this.collectRouteBreadcrumbs(snapshot.root);

    if (isDashboard) {
      const current = routeCrumbs.at(-1);
      this.definitions.set([
        {
          labelKey: current?.labelKey ?? DASHBOARD_LABEL_KEY,
          ...(current?.icon ? { icon: current.icon } : {}),
        },
      ]);
      return;
    }

    if (routeCrumbs.length === 0) {
      this.definitions.set([]);
      return;
    }

    const crumbs = routeCrumbs.map<BreadcrumbDefinition>((crumb, index) => ({
      labelKey: crumb.labelKey,
      ...(index < routeCrumbs.length - 1 && crumb.routerLink
        ? { routerLink: crumb.routerLink }
        : {}),
      ...(crumb.icon ? { icon: crumb.icon } : {}),
    }));

    const rootCrumbs: BreadcrumbDefinition[] = this.permissions.can('dashboard', 'view')
      ? [{ labelKey: DASHBOARD_LABEL_KEY, routerLink: DASHBOARD_PATH }]
      : [];

    this.definitions.set([...rootCrumbs, ...crumbs]);
  }

  private collectRouteBreadcrumbs(
    root: ActivatedRouteSnapshot,
  ): BreadcrumbDefinition[] {
    const crumbs: BreadcrumbDefinition[] = [];
    let route: ActivatedRouteSnapshot | null = root;
    let pathSegments: string[] = [];

    while (route) {
      pathSegments = [...pathSegments, ...route.url.map(segment => segment.path)];
      const data = route.data;
      const rawLabelKey = data?.['breadcrumb'];
      const routeLabelKey = typeof rawLabelKey === 'string' ? rawLabelKey.trim() : '';
      const lastSegment = route.url.at(-1)?.path ?? '';
      const labelKey = routeLabelKey || ROUTE_LABEL_KEYS[lastSegment] || '';

      if (labelKey) {
        const routerLink = this.buildRouterLink(pathSegments);
        const icon = this.readIcon(data);
        const previous = crumbs.at(-1);

        if (
          !previous ||
          previous.labelKey !== labelKey ||
          previous.routerLink !== routerLink
        ) {
          crumbs.push({
            labelKey,
            ...(routerLink ? { routerLink } : {}),
            ...(icon ? { icon } : {}),
          });
        }
      }

      route = route.firstChild;
    }

    return crumbs;
  }

  private buildRouterLink(pathSegments: readonly string[]): string | undefined {
    const path = pathSegments.filter(segment => segment.length > 0).join('/');
    return path ? `/${path}` : undefined;
  }

  private readIcon(data: Data | undefined): string | undefined {
    if (!data) return undefined;
    const rawIcon = data['breadcrumbIcon'] ?? data['icon'];
    return typeof rawIcon === 'string' && rawIcon.trim() ? rawIcon.trim() : undefined;
  }

  private isDashboardPath(url: string): boolean {
    const path = url.split(/[?#]/, 1)[0].replace(/\/+$/, '');
    return path === DASHBOARD_PATH;
  }
}
