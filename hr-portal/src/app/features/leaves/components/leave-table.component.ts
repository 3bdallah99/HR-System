import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslationService } from '../../../core/services/translation.service';
import { StatusBadgeComponent } from '../../../shared/ui/status-badge.component';
import { EmptyStateComponent } from '../../../shared/ui/empty-state.component';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import { LeaveTypePipe } from '../../../shared/pipes/leave-type.pipe';
import type { LeaveRow } from '../leave-list.component';

/** Table view of leave requests; HR gets approve/reject buttons on pending rows. */
@Component({
  selector: 'app-leave-table',
  standalone: true,
  imports: [CommonModule, StatusBadgeComponent, EmptyStateComponent, AppDatePipe, LeaveTypePipe],
  templateUrl: './leave-table.component.html',
  styleUrl: './leave-table.component.scss',
  host: { style: 'display: contents' }
})
export class LeaveTableComponent {
  ts = inject(TranslationService);

  items = input<LeaveRow[]>([]);
  loading = input(false);
  isHR = input(false);

  view = output<LeaveRow>();
  approve = output<number>();
  reject = output<number>();
  /** The employee withdraws their own pending request. */
  cancel = output<number>();
}
