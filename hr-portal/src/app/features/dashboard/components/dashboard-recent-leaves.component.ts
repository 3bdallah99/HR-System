import { Component, inject, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EmptyStateComponent } from '../../../shared/ui/empty-state.component';
import { StatusBadgeComponent } from '../../../shared/ui/status-badge.component';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import { LeaveTypePipe } from '../../../shared/pipes/leave-type.pipe';
import { RouterLink } from '@angular/router';
import { EmployeeLeaveRequest } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';

/** The employee's latest leave requests. */
@Component({
  selector: 'app-dashboard-recent-leaves',
  standalone: true,
  imports: [CommonModule, EmptyStateComponent, StatusBadgeComponent, AppDatePipe, LeaveTypePipe, RouterLink],
  templateUrl: './dashboard-recent-leaves.component.html',
  host: { style: 'display: contents' }
})
export class DashboardRecentLeavesComponent {
  ts = inject(TranslationService);

  myRecentLeaves = input<EmployeeLeaveRequest[]>([]);
}
