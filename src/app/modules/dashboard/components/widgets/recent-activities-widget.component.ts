import { Component, Input } from '@angular/core';
import { DashboardActivity } from '../../services/dashboard-dummy.service';

@Component({
  standalone: false,
  selector: 'app-recent-activities-widget',
  template: `
    <div class="card mb-8!">
      <div class="font-semibold text-xl mb-4">{{ 'DASHBOARD.RECENT_ACTIVITIES' | translate }}</div>
      <p-table [value]="activities" [paginator]="true" [rows]="5" responsiveLayout="scroll">
        <ng-template #header>
          <tr>
            <th pSortableColumn="name">{{ 'DASHBOARD.NAME' | translate }} <p-sortIcon field="name"></p-sortIcon></th>
            <th>{{ 'DASHBOARD.ACTIVITY' | translate }}</th>
            <th pSortableColumn="date">{{ 'DASHBOARD.DATE' | translate }} <p-sortIcon field="date"></p-sortIcon></th>
            <th>{{ 'DASHBOARD.STATUS' | translate }}</th>
          </tr>
        </ng-template>
        <ng-template #body let-item>
          <tr>
            <td style="min-width: 8rem;">{{ item.name }}</td>
            <td style="min-width: 12rem;">{{ item.activity }}</td>
            <td style="min-width: 6rem;">{{ item.date | date: 'dd/MM/yyyy' }}</td>
            <td style="min-width: 6rem;">
              <p-tag
                [value]="item.status"
                [severity]="item.status === 'Hoạt động' ? 'success' : 'warn'"
              />
            </td>
          </tr>
        </ng-template>
      </p-table>
    </div>
  `,
})
export class RecentActivitiesWidgetComponent {
  @Input({ required: true }) activities: DashboardActivity[] = [];
}