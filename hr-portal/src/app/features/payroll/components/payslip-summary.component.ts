import { Component, inject, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslationService } from '../../../core/services/translation.service';
import { CurrencyService } from '../../../core/services/currency.service';
import type { PayslipTotals } from '../payslip-list.component';

/** KPI cards above the payslips table. */
@Component({
  selector: 'app-payslip-summary',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './payslip-summary.component.html',
  host: { style: 'display: contents' }
})
export class PayslipSummaryComponent {
  ts = inject(TranslationService);
  currency = inject(CurrencyService);

  summary = input.required<PayslipTotals>();
}
