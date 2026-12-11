import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslationService } from '../../../core/services/translation.service';
import { CurrencyService } from '../../../core/services/currency.service';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import type { PayslipRow } from '../payslip-list.component';

/** Printable payslip popup. */
@Component({
  selector: 'app-payslip-detail-modal',
  standalone: true,
  imports: [CommonModule, AppDatePipe],
  templateUrl: './payslip-detail-modal.component.html',
  styleUrl: './payslip-detail-modal.component.scss',
  host: { style: 'display: contents' }
})
export class PayslipDetailModalComponent {
  ts = inject(TranslationService);
  currency = inject(CurrencyService);

  payslip = input.required<PayslipRow>();
  month = input(0);
  year = input(0);

  closed = output<void>();
  print = output<void>();

  onBackdropClick(event: MouseEvent) {
    if ((event.target as HTMLElement).classList.contains('modal')) {
      this.closed.emit();
    }
  }
}
