import { Component, Input } from '@angular/core';

@Component({
  standalone: false,
  selector: 'app-stats-widget',
  template: `
    <div class="col-span-12 lg:col-span-6 xl:col-span-3">
      <div class="card mb-0">
        <div class="flex justify-between mb-4">
          <div>
            <span class="block text-muted-color font-medium mb-4">{{ label }}</span>
            <div class="text-surface-900 dark:text-surface-0 font-medium text-xl">{{ value }}</div>
          </div>
          <div
            class="flex items-center justify-center rounded-2xl text-white neu-raised-sm"
            [class]="iconBg"
            style="width: 2.5rem; height: 2.5rem"
          >
            <i class="text-xl!" [class]="icon"></i>
          </div>
        </div>
        <span class="text-primary font-medium mr-1">{{ trend }}</span>
        <span class="text-muted-color">{{ trendLabel }}</span>
      </div>
    </div>
  `,
})
export class StatsWidgetComponent {
  @Input({ required: true }) label = '';
  @Input({ required: true }) value: string | number | null | undefined = '';
  @Input({ required: true }) icon = '';
  @Input({ required: true }) iconBg = '';
  @Input() trend = '';
  @Input() trendLabel = '';
}