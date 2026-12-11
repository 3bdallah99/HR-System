import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EmptyStateComponent } from '../../../shared/ui/empty-state.component';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import { LeaveTypePipe } from '../../../shared/pipes/leave-type.pipe';
import { RouterLink } from '@angular/router';
import { LeaveRequest } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';

/** Pending leave requests with a one-click approve. */
@Component({
  selector: 'app-dashboard-pending-approvals',
  standalone: true,
  imports: [CommonModule, EmptyStateComponent, AppDatePipe, LeaveTypePipe, RouterLink],
  templateUrl: './dashboard-pending-approvals.component.html',
  // The host is the grid column, so Bootstrap's `.row > *` gutters apply to it.
  host: { class: 'col-12 col-lg-8' }
})
export class DashboardPendingApprovalsComponent {
  ts = inject(TranslationService);

  pendingLeaves = input<LeaveRequest[]>([]);
  isLoadingHR = input(false);

  approve = output<number>();
}
