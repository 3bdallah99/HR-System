import { Component, inject, input } from '@angular/core';
import { TranslationService } from '../../../core/services/translation.service';
import { TardinessSummary } from '../../../core/models';

/** Allowed vs. actual vs. deductible late minutes for one employee and month. */
@Component({
  selector: 'app-attendance-tardiness-card',
  standalone: true,
  host: { style: 'display: contents' },
  templateUrl: './attendance-tardiness-card.component.html'
})
export class AttendanceTardinessCardComponent {
  ts = inject(TranslationService);
  summary = input.required<TardinessSummary>();
}
