import { Component, inject, input, output } from '@angular/core';
import { TranslationService } from '../../../core/services/translation.service';

/** Search box and count above the department list. */
@Component({
  selector: 'app-department-filters',
  standalone: true,
  templateUrl: './department-filters.component.html',
  host: { style: 'display: contents' }
})
export class DepartmentFiltersComponent {
  ts = inject(TranslationService);

  searchTerm = input('');
  total = input(0);

  search = output<string>();

  onSearchInput(event: Event) {
    this.search.emit((event.target as HTMLInputElement).value);
  }
}
