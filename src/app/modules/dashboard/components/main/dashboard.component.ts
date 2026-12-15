import { Component, inject, OnInit, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DashboardService } from '../../services/dashboard.service';
import { DashboardDummyService, DashboardDummyData } from '../../services/dashboard-dummy.service';

@Component({
  standalone: false,
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  protected readonly dashboardService = inject(DashboardService);
  protected readonly dummyService = inject(DashboardDummyService);
  protected readonly dummyData = this.dummyService.data;
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.dashboardService
      .loadStats()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
    this.dummyService
      .load()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }
}
