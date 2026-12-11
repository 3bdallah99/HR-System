import { Component, inject, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EmptyStateComponent } from '../../../shared/ui/empty-state.component';
import { LeaveTypePipe } from '../../../shared/pipes/leave-type.pipe';
import { RouterLink } from '@angular/router';
import { LeaveBalance } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';

/** The employee's leave balances. */
@Component({
  selector: 'app-dashboard-balance-overview',
  standalone: true,
  imports: [CommonModule, EmptyStateComponent, LeaveTypePipe, RouterLink],
  templateUrl: './dashboard-balance-overview.component.html',
  // The host is the grid column, so Bootstrap's `.row > *` gutters apply to it.
  host: { class: 'col-12 col-lg-6' }
})
export class DashboardBalanceOverviewComponent {
  ts = inject(TranslationService);

  leaveBalances = input<LeaveBalance[]>([]);
  isLoadingEmployee = input(false);
}
