import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { MenuModule } from 'primeng/menu';
import { RippleModule } from 'primeng/ripple';
import { ChartModule } from 'primeng/chart';

import { DashboardRoutingModule } from './dashboard-routing.module';
import { DashboardComponent } from './components/main/dashboard.component';
import { StatsWidgetComponent } from './components/widgets/stats-widget.component';
import { RecentActivitiesWidgetComponent } from './components/widgets/recent-activities-widget.component';
import { TeamsWidgetComponent } from './components/widgets/teams-widget.component';
import { RevenueWidgetComponent } from './components/widgets/revenue-widget.component';
import { NotificationsWidgetComponent } from './components/widgets/notifications-widget.component';

@NgModule({
  declarations: [
    DashboardComponent,
    StatsWidgetComponent,
    RecentActivitiesWidgetComponent,
    TeamsWidgetComponent,
    RevenueWidgetComponent,
    NotificationsWidgetComponent,
  ],
  imports: [
    CommonModule,
    DashboardRoutingModule,
    TranslateModule,
    ProgressSpinnerModule,
    TableModule,
    TagModule,
    ButtonModule,
    MenuModule,
    RippleModule,
    ChartModule,
  ],
})
export class DashboardModule {}
