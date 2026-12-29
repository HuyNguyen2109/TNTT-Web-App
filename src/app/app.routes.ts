import { Routes } from '@angular/router';
import { AuthGuard } from './core/guards/auth.guard';
import { PermissionGuard } from './core/guards/permission.guard';
import { ShellComponent } from './shared/layout/shell/shell.component';

export const routes: Routes = [
  // Public — BFF handles real OIDC callback, this just shows a spinner
  {
    path: 'callback',
    loadComponent: () =>
      import('./core/auth-callback/auth-callback.component').then(
        m => m.AuthCallbackComponent,
      ),
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./core/login/login.component').then(m => m.LoginComponent),
  },
  {
    path: 'access-denied',
    loadComponent: () =>
      import('./core/access-denied/access-denied.component').then(
        m => m.AccessDeniedComponent,
      ),
  },

  // All authenticated routes rendered inside the Shell layout
  {
    path: '',
    component: ShellComponent,
    canActivate: [AuthGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        canActivate: [PermissionGuard],
        data: { resource: 'dashboard', breadcrumb: 'NAV.DASHBOARD' },
        loadChildren: () =>
          import('./modules/dashboard/dashboard.module').then(m => m.DashboardModule),
      },
      {
        path: 'children',
        canActivate: [PermissionGuard],
        data: { resource: 'children', breadcrumb: 'NAV.CHILDREN' },
        loadChildren: () =>
          import('./modules/children/children.module').then(m => m.ChildrenModule),
      },
      {
        path: 'members',
        canActivate: [PermissionGuard],
        data: { resource: 'members', breadcrumb: 'NAV.MEMBERS' },
        loadChildren: () =>
          import('./modules/members/members.module').then(m => m.MembersModule),
      },
      {
        path: 'funds',
        canActivate: [PermissionGuard],
        data: { resource: 'funds', breadcrumb: 'NAV.FUNDS' },
        loadChildren: () =>
          import('./modules/funds/funds.module').then(m => m.FundsModule),
      },
      {
        path: 'classes',
        canActivate: [PermissionGuard],
        data: { resource: 'classes', breadcrumb: 'NAV.CLASSES' },
        loadChildren: () =>
          import('./modules/classes/classes.module').then(m => m.ClassesModule),
      },
      {
        path: 'events',
        canActivate: [PermissionGuard],
        data: { resource: 'events', breadcrumb: 'NAV.EVENTS' },
        loadChildren: () =>
          import('./modules/events/events.module').then(m => m.EventsModule),
      },
      {
        path: 'documents',
        canActivate: [PermissionGuard],
        data: { resource: 'documents', breadcrumb: 'NAV.DOCUMENTS' },
        loadChildren: () =>
          import('./modules/documents/documents.module').then(m => m.DocumentsModule),
      },
    ],
  },

  { path: '**', redirectTo: 'dashboard' },
];
