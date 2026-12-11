import { Component, inject, input } from '@angular/core';
import { TranslationService } from '../../../core/services/translation.service';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import { EmployeeAttendanceRecord } from '../../../core/models';
import { resolveItemStatus } from '../attendance.util';
import { AttendanceStatusBadgeComponent } from './attendance-status-badge.component';

/** One employee's daily records for the chosen month. */
@Component({
  selector: 'app-attendance-employee-timesheet',
  standalone: true,
  imports: [AppDatePipe, AttendanceStatusBadgeComponent],
  host: { style: 'display: contents' },
  templateUrl: './attendance-employee-timesheet.component.html'
})
export class AttendanceEmployeeTimesheetComponent {
  ts = inject(TranslationService);
  employeeRecords = input.required<EmployeeAttendanceRecord[]>();

  readonly resolveItemStatus = resolveItemStatus;
}
