import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Employee } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';
import { CurrencyService } from '../../../core/services/currency.service';
import { AvatarComponent } from '../../../shared/ui/avatar.component';
import { StatusBadgeComponent } from '../../../shared/ui/status-badge.component';

import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';

/** Card grid view of employees, with loading skeletons. */
@Component({
  selector: 'app-employee-cards',
  standalone: true,
  imports: [CommonModule, AvatarComponent, StatusBadgeComponent, AppDatePipe],
  templateUrl: './employee-cards.component.html',
  styleUrl: './employee-cards.component.scss',
  host: { style: 'display: contents' }
})
export class EmployeeCardsComponent {
  ts = inject(TranslationService);
  currency = inject(CurrencyService);

  items = input<Employee[]>([]);
  loading = input(false);

  view = output<Employee>();
  edit = output<Employee>();
  remove = output<number>();
}
