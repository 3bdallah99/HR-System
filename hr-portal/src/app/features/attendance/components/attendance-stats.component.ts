import { Component, inject, input } from '@angular/core';
import { TranslationService } from '../../../core/services/translation.service';
import { AttendanceSummary } from '../../../core/models';

/** Present / late / absent / on-leave KPI cards for the selected day. */
@Component({
  selector: 'app-attendance-stats',
  standalone: true,
  host: { style: 'display: contents' },
  templateUrl: './attendance-stats.component.html'
})
export class AttendanceStatsComponent {
  ts = inject(TranslationService);
  stats = input.required<AttendanceSummary>();
}
