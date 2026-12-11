import { Component, inject, input, output } from '@angular/core';
import { TranslationService } from '../../../core/services/translation.service';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import { MonthlyAttendanceMatrix } from '../../../core/models';

/** Summary cards and the employee × day grid with a sticky name column. */
@Component({
  selector: 'app-attendance-month-matrix',
  standalone: true,
  imports: [AppDatePipe],
  host: { style: 'display: contents' },
  templateUrl: './attendance-month-matrix.component.html',
  styleUrl: './attendance-month-matrix.component.scss'
})
export class AttendanceMonthMatrixComponent {
  ts = inject(TranslationService);
  data = input.required<MonthlyAttendanceMatrix | null>();
  loading = input.required<boolean>();
  drillDown = output<number>();
}
