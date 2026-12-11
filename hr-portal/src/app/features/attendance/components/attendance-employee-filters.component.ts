import { Component, inject, input, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslationService } from '../../../core/services/translation.service';
import { Employee } from '../../../core/models';
import { MONTHS } from '../attendance.util';

/** Employee / month / year pickers of the timesheet tab. */
@Component({
  selector: 'app-attendance-employee-filters',
  standalone: true,
  imports: [FormsModule],
  host: { style: 'display: contents' },
  templateUrl: './attendance-employee-filters.component.html'
})
export class AttendanceEmployeeFiltersComponent {
  ts = inject(TranslationService);
  readonly months = MONTHS;
  employees = input.required<Employee[]>();
  /** False for an employee viewing their own timesheet: no picker, wider month/year. */
  showEmployeePicker = input(true);
  employeeId = model.required<number | undefined>();
  /** Bound to native selects, so these may come back as strings; the parent converts. */
  month = model.required<number | string>();
  year = model.required<number | string>();
  /** Any picker changed, or Refresh was clicked. */
  changed = output<void>();
}
