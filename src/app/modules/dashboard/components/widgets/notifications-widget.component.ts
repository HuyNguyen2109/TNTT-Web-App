import { Component, Input } from '@angular/core';
import { DashboardNotificationGroup } from '../../services/dashboard-dummy.service';

@Component({
  standalone: false,
  selector: 'app-notifications-widget',
  template: `
    <div class="card mb-0">
      <div class="flex items-center justify-between mb-4">
        <div class="font-semibold text-xl">{{ 'DASHBOARD.NOTIFICATIONS' | translate }}</div>
        <div>
          <button
            pButton
            type="button"
            icon="pi pi-ellipsis-v"
            class="p-button-rounded p-button-text p-button-plain"
            (click)="menu.toggle($event)"
          ></button>
          <p-menu #menu [popup]="true" [model]="menuItems"></p-menu>
        </div>
      </div>

      <ng-container *ngFor="let group of groups; let last = last">
        <span class="block text-muted-color font-medium mb-3">{{ group.period }}</span>
        <ul class="p-0 mx-0 list-none" [class]="last ? 'mb-0' : 'mb-4'">
          <li
            *ngFor="let item of group.items; let i = index"
            class="flex items-center py-2"
            [class]="i < group.items.length - 1 ? 'border-b border-surface' : ''"
          >
            <div
              class="w-12 h-12 flex items-center justify-center rounded-full mr-4 shrink-0 neu-raised-sm"
              [class]="item.color"
            >
              <i class="text-xl!" [class]="item.icon + ' ' + item.iconColor"></i>
            </div>
            <span class="text-surface-700 dark:text-surface-100 leading-normal">{{ item.message }}</span>
          </li>
        </ul>
      </ng-container>
    </div>
  `,
})
export class NotificationsWidgetComponent {
  @Input({ required: true }) groups: DashboardNotificationGroup[] = [];

  menuItems = [
    { label: 'Thêm mới', icon: 'pi pi-fw pi-plus' },
    { label: 'Xóa', icon: 'pi pi-fw pi-trash' },
  ];
}