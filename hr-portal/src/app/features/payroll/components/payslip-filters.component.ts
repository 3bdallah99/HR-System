import { Component, inject, input, model, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslationService } from '../../../core/services/translation.service';
import { BlurOnWheelDirective } from '../../../shared/directives/blur-on-wheel.directive';

/** Month/year pickers and the search button for payslips. */
@Component({
  selector: 'app-payslip-filters',
  standalone: true,
  imports: [CommonModule, FormsModule, BlurOnWheelDirective],
  templateUrl: './payslip-filters.component.html',
  host: { style: 'display: contents' }
})
export class PayslipFiltersComponent {
  ts = inject(TranslationService);

  month = model.required<number>();
  year = model.required<number>();
  loading = input(false);

  search = output<void>();

  months = Array.from({ length: 12 }, (_, i) => i + 1);

  getMonthName(m: number): string {
    if (m < 1 || m > 12) return `${m}`;
    // Month name in the current UI language (Egyptian/Gregorian month names in Arabic).
    return new Date(2000, m - 1, 1).toLocaleString(this.ts.isRtl() ? 'ar-EG' : 'en-US', { month: 'long' });
  }
}
