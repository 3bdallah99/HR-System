import { Component, inject, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TardinessSummary } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';

/** The employee's tardiness for this month. */
@Component({
  selector: 'app-dashboard-tardiness-widget',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard-tardiness-widget.component.html',
  // The host is the grid column, so Bootstrap's `.row > *` gutters apply to it.
  host: { class: 'col-12 col-lg-6' }
})
export class DashboardTardinessWidgetComponent {
  ts = inject(TranslationService);

  month = input(0);
  tardinessSummary = input<TardinessSummary | null>(null);
  isLoadingEmployee = input(false);

  tardinessPercentage(tData: TardinessSummary): number {
    if (!tData) return 0;
    return Math.min(100, Math.round((tData.totalLateMinutes / 60) * 100));
  }

  tardinessProgressClass(tData: TardinessSummary): string {
    if (tData.totalLateMinutes > 60) return 'bg-danger';
    if (tData.totalLateMinutes > 45) return 'bg-warning';
    return 'bg-success';
  }
}
