import { Component, inject, input, output } from '@angular/core';
import { Department } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';

/** Search box, department filter and total count above the employee list. */
@Component({
  selector: 'app-employee-filters',
  standalone: true,
  templateUrl: './employee-filters.component.html',
  host: { style: 'display: contents' }
})
export class EmployeeFiltersComponent {
  ts = inject(TranslationService);

  searchTerm = input('');
  departmentId = input<number | null>(null);
  departments = input<Department[]>([]);
  totalCount = input(0);

  /** Raw keystrokes; the page debounces them. */
  search = output<string>();
  departmentChange = output<number | null>();

  onSearchInput(event: Event) {
    this.search.emit((event.target as HTMLInputElement).value);
  }

  onDepartmentPicked(event: Event) {
    const val = (event.target as HTMLSelectElement).value;
    this.departmentChange.emit(val ? Number(val) : null);
  }
}
