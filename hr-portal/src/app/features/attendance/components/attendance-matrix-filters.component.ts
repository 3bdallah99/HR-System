import { Component, inject, input, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslationService } from '../../../core/services/translation.service';
import { Department } from '../../../core/models';
import { MONTHS } from '../attendance.util';

/** Year / month / department / cycle controls of the monthly matrix. */
@Component({
  selector: 'app-attendance-matrix-filters',
  standalone: true,
  imports: [FormsModule],
  host: { style: 'display: contents' },
  templateUrl: './attendance-matrix-filters.component.html'
})
export class AttendanceMatrixFiltersComponent {
  ts = inject(TranslationService);
  readonly months = MONTHS;
  /** Bound to native selects, so these may come back as strings; the parent converts. */
  year = model.required<number | string>();
  month = model.required<number | string>();
  departmentId = model.required<number | undefined>();
  departments = input.required<{ id: number; name: string }[]>();
  isPayrollCycle = input.required<boolean>();
  loading = input.required<boolean>();
  togglePayrollCycle = output<void>();
  load = output<void>();
}
