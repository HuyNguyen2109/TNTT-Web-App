import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin, map, tap } from 'rxjs';

export interface DashboardActivity {
  id: number;
  name: string;
  activity: string;
  date: string;
  status: string;
}

export interface DashboardTeam {
  id: number;
  name: string;
  subtitle: string;
  percent: number;
  color: string;
  textColor: string;
}

export interface DashboardRevenue {
  labels: string[];
  datasets: { label: string; data: number[] }[];
}

export interface DashboardNotificationItem {
  icon: string;
  color: string;
  iconColor: string;
  message: string;
}

export interface DashboardNotificationGroup {
  period: string;
  items: DashboardNotificationItem[];
}

export interface DashboardDummyData {
  activities: DashboardActivity[];
  teams: DashboardTeam[];
  revenue: DashboardRevenue;
  notifications: DashboardNotificationGroup[];
}

/**
 * Loads dummy dashboard data from the JSON files in this folder.
 * Replace these files (or swap this service for real API calls) when the
 * backend is ready.
 */
@Injectable({ providedIn: 'root' })
export class DashboardDummyService {
  private readonly http = inject(HttpClient);

  private readonly _data = signal<DashboardDummyData | null>(null);
  readonly data = this._data.asReadonly();

  load(): Observable<DashboardDummyData> {
    const source = forkJoin({
      activities: this.http.get<DashboardActivity[]>('./modules/dashboard/services/dashboard-activities.json'),
      teams: this.http.get<DashboardTeam[]>('./modules/dashboard/services/dashboard-teams.json'),
      revenue: this.http.get<DashboardRevenue>('./modules/dashboard/services/dashboard-revenue.json'),
      notifications: this.http.get<{ groups: DashboardNotificationGroup[] }>(
        './modules/dashboard/services/dashboard-notifications.json',
      ),
    });
    return source.pipe(
      map(({ activities, teams, revenue, notifications }) => ({
        activities,
        teams,
        revenue,
        notifications: notifications.groups,
      })),
      tap((data) => this._data.set(data)),
    );
  }
}