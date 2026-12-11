import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Department } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';
import { EmptyStateComponent } from '../../../shared/ui/empty-state.component';
import { deptGradient } from '../department.util';

/** Table view of departments, with loading skeletons and the empty state. */
@Component({
  selector: 'app-department-table',
  standalone: true,
  imports: [CommonModule, EmptyStateComponent],
  templateUrl: './department-table.component.html',
  styleUrl: './department-table.component.scss',
  host: { style: 'display: contents' }
})
export class DepartmentTableComponent {
  ts = inject(TranslationService);

  items = input<Department[]>([]);
  loading = input(false);

  view = output<Department>();
  edit = output<Department>();
  remove = output<number>();

  readonly deptGradient = deptGradient;
}
