import { Component, Input } from '@angular/core';
import { DashboardTeam } from '../../services/dashboard-dummy.service';

@Component({
  standalone: false,
  selector: 'app-teams-widget',
  template: `
    <div class="card mb-0">
      <div class="flex justify-between items-center mb-4">
        <div class="font-semibold text-xl">{{ 'DASHBOARD.TEAMS' | translate }}</div>
      </div>
      <ul class="list-none p-0 m-0">
        <li
          *ngFor="let team of teams; let last = last"
          class="flex flex-col md:flex-row md:items-center md:justify-between"
          [class.mb-4]="!last"
          [class.mb-0]="last"
        >
          <div>
            <span class="text-surface-900 dark:text-surface-0 font-medium mr-2 mb-1 md:mb-0">{{ team.name }}</span>
            <div class="mt-1 text-muted-color">{{ team.subtitle }}</div>
          </div>
          <div class="mt-2 md:mt-0 flex items-center">
            <div class="neu-inset-sm rounded-full overflow-hidden w-40 lg:w-24" style="height: 8px">
              <div class="h-full rounded-full" [class]="team.color" [style.width.%]="team.percent"></div>
            </div>
            <span class="ml-4 font-medium" [class]="team.textColor">{{ team.percent }}%</span>
          </div>
        </li>
      </ul>
    </div>
  `,
})
export class TeamsWidgetComponent {
  @Input({ required: true }) teams: DashboardTeam[] = [];
}