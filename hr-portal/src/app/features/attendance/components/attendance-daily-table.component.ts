import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslationService } from '../../../core/services/translation.service';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import { AttendanceRecord } from '../../../core/models';
import { resolveItemStatus } from '../attendance.util';
import { AttendanceStatusBadgeComponent } from './attendance-status-badge.component';

/** The selected day's records, with simple previous/next paging. */
@Component({
  selector: 'app-attendance-daily-table',
  standalone: true,
  imports: [CommonModule, AppDatePipe, AttendanceStatusBadgeComponent],
  host: { style: 'display: contents' },
  templateUrl: './attendance-daily-table.component.html'
})
export class AttendanceDailyTableComponent {
  ts = inject(TranslationService);
  items = input.required<AttendanceRecord[]>();
  loading = input.required<boolean>();
  page = input.required<number>();
  pageSize = input.required<number>();
  totalCount = input.required<number>();
  pageChange = output<number>();
  /** Open this employee's timesheet. */
  drillDown = output<number>();

  readonly resolveItemStatus = resolveItemStatus;
}
