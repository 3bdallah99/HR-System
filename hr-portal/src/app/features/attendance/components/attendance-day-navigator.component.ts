import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslationService } from '../../../core/services/translation.service';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';

/** Previous / date picker / next / today bar of the daily view. */
@Component({
  selector: 'app-attendance-day-navigator',
  standalone: true,
  imports: [CommonModule, FormsModule, AppDatePipe],
  host: { style: 'display: contents' },
  templateUrl: './attendance-day-navigator.component.html'
})
export class AttendanceDayNavigatorComponent {
  ts = inject(TranslationService);
  /** `yyyy-MM-dd`. */
  date = input.required<string>();
  /** Move by this many days. */
  shift = output<number>();
  dateChange = output<string>();
  today = output<void>();

  onPicked(value: string) {
    // Clearing the native picker gives ''; ignore it like before.
    if (value) this.dateChange.emit(value);
  }
}
