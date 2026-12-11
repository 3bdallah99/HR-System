import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { LeaveType } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';

export type LeaveForm = FormGroup<{
  leaveType: FormControl<LeaveType>;
  startDate: FormControl<string>;
  endDate: FormControl<string>;
  reason: FormControl<string>;
}>;

/** Slide-in "request leave" card. The page owns the form group and submits it. */
@Component({
  selector: 'app-leave-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './leave-form.component.html',
  styleUrl: './leave-form.component.scss',
  host: { style: 'display: contents' }
})
export class LeaveFormComponent {
  ts = inject(TranslationService);

  form = input.required<LeaveForm>();
  show = input(false);
  submitting = input(false);

  save = output<void>();
  cancel = output<void>();
}
