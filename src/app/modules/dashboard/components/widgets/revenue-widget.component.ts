import { Component, Input, OnChanges, SimpleChanges, afterNextRender, signal } from '@angular/core';
import { DashboardRevenue } from '../../services/dashboard-dummy.service';

@Component({
  standalone: false,
  selector: 'app-revenue-widget',
  template: `
    <div class="card mb-8!">
      <div class="font-semibold text-xl mb-4">{{ 'DASHBOARD.REVENUE' | translate }}</div>
      <p-chart type="bar" [data]="chartData()" [options]="chartOptions()" class="h-100" />
    </div>
  `,
})
export class RevenueWidgetComponent implements OnChanges {
  @Input() revenue: DashboardRevenue | null = null;

  chartData = signal<unknown>(null);
  chartOptions = signal<unknown>(null);

  constructor() {
    afterNextRender(() => {
      setTimeout(() => this.initChart(), 150);
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['revenue'] && this.revenue) {
      setTimeout(() => this.initChart(), 150);
    }
  }

  private initChart(): void {
    if (!this.revenue) return;

    const documentStyle = getComputedStyle(document.documentElement);
    const textColor = documentStyle.getPropertyValue('--text-color');
    const borderColor = documentStyle.getPropertyValue('--surface-border');
    const textMutedColor = documentStyle.getPropertyValue('--text-color-secondary');

    this.chartData.set({
      labels: this.revenue.labels,
      datasets: [
        {
          type: 'bar',
          label: this.revenue.datasets[0]?.label ?? '',
          backgroundColor: documentStyle.getPropertyValue('--p-primary-400'),
          data: this.revenue.datasets[0]?.data ?? [],
          barThickness: 32,
        },
        {
          type: 'bar',
          label: this.revenue.datasets[1]?.label ?? '',
          backgroundColor: documentStyle.getPropertyValue('--p-primary-300'),
          data: this.revenue.datasets[1]?.data ?? [],
          barThickness: 32,
        },
        {
          type: 'bar',
          label: this.revenue.datasets[2]?.label ?? '',
          backgroundColor: documentStyle.getPropertyValue('--p-primary-200'),
          data: this.revenue.datasets[2]?.data ?? [],
          borderRadius: { topLeft: 8, topRight: 8, bottomLeft: 0, bottomRight: 0 },
          borderSkipped: false,
          barThickness: 32,
        },
      ],
    });

    this.chartOptions.set({
      maintainAspectRatio: false,
      aspectRatio: 0.8,
      plugins: {
        legend: { labels: { color: textColor } },
      },
      scales: {
        x: {
          stacked: true,
          ticks: { color: textMutedColor },
          grid: { color: 'transparent', borderColor: 'transparent' },
        },
        y: {
          stacked: true,
          ticks: { color: textMutedColor },
          grid: { color: borderColor, borderColor: 'transparent', drawTicks: false },
        },
      },
    });
  }
}