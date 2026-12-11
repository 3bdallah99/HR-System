import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { TranslationService } from '../../../core/services/translation.service';

export type DepartmentForm = FormGroup<{ name: FormControl<string> }>;

/** Slide-in add/edit card. The page owns the form group and does the saving. */
@Component({
  selector: 'app-department-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './department-form.component.html',
  styleUrl: './department-form.component.scss',
  host: { style: 'display: contents' }
})
export class DepartmentFormComponent {
  ts = inject(TranslationService);

  form = input.required<DepartmentForm>();
  show = input(false);
  editingId = input<number | null>(null);
  submitting = input(false);

  save = output<void>();
  cancel = output<void>();
}
