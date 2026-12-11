import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LeaveStatus } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';
import { StatusBadgeComponent } from '../../../shared/ui/status-badge.component';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import { LeaveTypePipe } from '../../../shared/pipes/leave-type.pipe';
import type { LeaveRow } from '../leave-list.component';

/** Popup with one leave request; HR can approve or reject a pending one from here. */
@Component({
  selector: 'app-leave-details-modal',
  standalone: true,
  imports: [CommonModule, StatusBadgeComponent, AppDatePipe, LeaveTypePipe],
  templateUrl: './leave-details-modal.component.html',
  styleUrl: './leave-details-modal.component.scss',
  host: { style: 'display: contents' }
})
export class LeaveDetailsModalComponent {
  ts = inject(TranslationService);

  request = input.required<LeaveRow>();
  isHR = input(false);

  closed = output<void>();
  approve = output<number>();
  reject = output<number>();

  getLeaveGradient(status: LeaveStatus): string {
    switch (status) {
      case 'Approved': return 'linear-gradient(135deg, #059669 0%, var(--success) 100%)';
      case 'Rejected': return 'linear-gradient(135deg, #dc2626 0%, #f43f5e 100%)';
      default: return 'linear-gradient(135deg, #d97706 0%, var(--warning) 100%)';
    }
  }
}
