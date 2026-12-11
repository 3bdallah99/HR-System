import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslationService } from '../../../core/services/translation.service';
import { CurrencyService } from '../../../core/services/currency.service';
import { EmptyStateComponent } from '../../../shared/ui/empty-state.component';
import type { PayslipRow } from '../payslip-list.component';

/** The payslips table; a row click opens its detail. */
@Component({
  selector: 'app-payslip-table',
  standalone: true,
  imports: [CommonModule, EmptyStateComponent],
  templateUrl: './payslip-table.component.html',
  host: { style: 'display: contents' }
})
export class PayslipTableComponent {
  ts = inject(TranslationService);
  currency = inject(CurrencyService);

  items = input<PayslipRow[]>([]);
  loading = input(false);
  /** Picks the empty-state text: HR can run payroll, an employee waits for it. */
  isHR = input(false);

  view = output<PayslipRow>();
}
