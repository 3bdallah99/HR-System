import { Component, inject, input, output } from '@angular/core';
import { LeaveStatus } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';

/** Search box, status filter and count above the leave list. */
@Component({
  selector: 'app-leave-filters',
  standalone: true,
  templateUrl: './leave-filters.component.html',
  host: { style: 'display: contents' }
})
export class LeaveFiltersComponent {
  ts = inject(TranslationService);

  searchTerm = input('');
  status = input<LeaveStatus | ''>('');
  total = input(0);
  /** HR searches by employee name too; an employee only by reason. */
  isHR = input(false);

  search = output<string>();
  statusChange = output<LeaveStatus | ''>();

  onSearchInput(event: Event) {
    this.search.emit((event.target as HTMLInputElement).value);
  }

  onStatusPicked(event: Event) {
    this.statusChange.emit((event.target as HTMLSelectElement).value as LeaveStatus | '');
  }
}
