import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Department, Position } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';
import { CurrencyService } from '../../../core/services/currency.service';

export type EmployeeForm = FormGroup<{
  name: FormControl<string>;
  email: FormControl<string>;
  phone: FormControl<string>;
  address: FormControl<string>;
  hireDate: FormControl<string>;
  departmentId: FormControl<number | null>;
  positionId: FormControl<number | null>;
  isActive: FormControl<boolean>;
}>;

/** Slide-in add/edit card. The page owns the form group and does the saving. */
@Component({
  selector: 'app-employee-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './employee-form.component.html',
  styleUrl: './employee-form.component.scss',
  host: { style: 'display: contents' }
})
export class EmployeeFormComponent {
  ts = inject(TranslationService);
  currency = inject(CurrencyService);

  form = input.required<EmployeeForm>();
  show = input(false);
  editingId = input<number | null>(null);
  submitting = input(false);
  departments = input<Department[]>([]);
  positions = input<Position[]>([]);

  save = output<void>();
  cancel = output<void>();
  departmentChange = output<void>();
}
