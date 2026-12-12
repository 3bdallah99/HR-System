import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Employee } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';
import { CurrencyService } from '../../../core/services/currency.service';
import { avatarGradient, initialsOf } from '../../../shared/ui/avatar.component';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';

/** Profile overlay for one employee. */
@Component({
  selector: 'app-employee-details-modal',
  standalone: true,
  imports: [CommonModule, AppDatePipe],
  templateUrl: './employee-details-modal.component.html',
  styleUrl: './employee-details-modal.component.scss',
  host: { style: 'display: contents' }
})
export class EmployeeDetailsModalComponent {
  ts = inject(TranslationService);
  currency = inject(CurrencyService);

  employee = input.required<Employee>();

  closed = output<void>();
  edit = output<Employee>();
  remove = output<number>();
  resetPassword = output<Employee>();

  readonly avatarGradient = avatarGradient;
  readonly initialsOf = initialsOf;
}
