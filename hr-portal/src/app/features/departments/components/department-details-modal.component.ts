import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Department } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';
import { deptGradient } from '../department.util';

/** Popup with one department's details and edit/delete actions. */
@Component({
  selector: 'app-department-details-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './department-details-modal.component.html',
  styleUrl: './department-details-modal.component.scss',
  host: { style: 'display: contents' }
})
export class DepartmentDetailsModalComponent {
  ts = inject(TranslationService);

  department = input.required<Department>();

  closed = output<void>();
  edit = output<Department>();
  remove = output<number>();

  readonly deptGradient = deptGradient;
}
