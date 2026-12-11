import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Department } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';
import { deptGradient } from '../department.util';

/** Card grid view of departments, with loading skeletons. */
@Component({
  selector: 'app-department-cards',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './department-cards.component.html',
  styleUrl: './department-cards.component.scss',
  host: { style: 'display: contents' }
})
export class DepartmentCardsComponent {
  ts = inject(TranslationService);

  items = input<Department[]>([]);
  loading = input(false);

  view = output<Department>();
  edit = output<Department>();
  remove = output<number>();

  readonly deptGradient = deptGradient;
}
