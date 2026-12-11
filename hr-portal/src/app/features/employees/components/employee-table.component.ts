import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Employee } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';
import { CurrencyService } from '../../../core/services/currency.service';
import { AvatarComponent } from '../../../shared/ui/avatar.component';
import { StatusBadgeComponent } from '../../../shared/ui/status-badge.component';
import { EmptyStateComponent } from '../../../shared/ui/empty-state.component';

/** Table view of employees, with loading skeletons and the empty state. */
@Component({
  selector: 'app-employee-table',
  standalone: true,
  imports: [CommonModule, AvatarComponent, StatusBadgeComponent, EmptyStateComponent],
  templateUrl: './employee-table.component.html',
  styleUrl: './employee-table.component.scss',
  host: { style: 'display: contents' }
})
export class EmployeeTableComponent {
  ts = inject(TranslationService);
  currency = inject(CurrencyService);

  items = input<Employee[]>([]);
  loading = input(false);

  view = output<Employee>();
  edit = output<Employee>();
  remove = output<number>();
}
