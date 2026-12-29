import { Component, Input } from '@angular/core';
import { DashboardActivity } from '../../services/dashboard-dummy.service';

@Component({
  standalone: false,
  selector: 'app-recent-activities-widget',
  template: `
    <div class="card">
      <div class="font-semibold text-xl mb-4">{{ 'DASHBOARD.RECENT_ACTIVITIES' | translate }}</div>
      <div class="recent-activities-table-wrap">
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
              <td class="recent-activities-name">{{ item.name }}</td>
              <td class="recent-activities-activity">{{ item.activity }}</td>
              <td class="recent-activities-date">{{ item.date | date: 'dd/MM/yyyy' }}</td>
              <td class="recent-activities-status">
                <p-tag
                  [value]="item.status"
                  [severity]="item.status === 'Hoạt động' ? 'success' : 'warn'"
                />
              </td>
            </tr>
          </ng-template>
        </p-table>
      </div>
    </div>
  `,
})
export class RecentActivitiesWidgetComponent {
  @Input({ required: true }) activities: DashboardActivity[] = [];
}
