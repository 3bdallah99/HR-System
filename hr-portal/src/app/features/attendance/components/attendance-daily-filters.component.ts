import { Component, inject, input, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslationService } from '../../../core/services/translation.service';
import { AttendanceStatus } from '../../../core/models';

/** Search box (filters the loaded day locally), status filter and reset. */
@Component({
  selector: 'app-attendance-daily-filters',
  standalone: true,
  imports: [FormsModule],
  host: { style: 'display: contents' },
  templateUrl: './attendance-daily-filters.component.html'
})
export class AttendanceDailyFiltersComponent {
  ts = inject(TranslationService);
  searchTerm = model.required<string>();
  status = input.required<AttendanceStatus | ''>();
  /** The status filter is applied server-side, so the parent reloads on change. */
  statusChange = output<AttendanceStatus | ''>();
  reset = output<void>();
}
