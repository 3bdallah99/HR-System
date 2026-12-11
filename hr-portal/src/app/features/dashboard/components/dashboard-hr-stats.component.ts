import { Component, inject, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslationService } from '../../../core/services/translation.service';
import { CurrencyService } from '../../../core/services/currency.service';

/** KPI cards on the HR dashboard. */
@Component({
  selector: 'app-dashboard-hr-stats',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard-hr-stats.component.html',
  host: { style: 'display: contents' }
})
export class DashboardHrStatsComponent {
  ts = inject(TranslationService);
  currency = inject(CurrencyService);

  totalEmployees = input(0);
  totalDepartments = input(0);
  pendingLeavesCount = input(0);
  monthlyDisbursed = input(0);
}
