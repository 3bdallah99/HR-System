import { Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslationService } from '../../../core/services/translation.service';
import { StatusBadgeComponent } from '../../../shared/ui/status-badge.component';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';
import { LeaveTypePipe } from '../../../shared/pipes/leave-type.pipe';
import type { LeaveRow } from '../leave-list.component';

/** Card grid view of leave requests, with loading skeletons. */
@Component({
  selector: 'app-leave-cards',
  standalone: true,
  imports: [CommonModule, StatusBadgeComponent, AppDatePipe, LeaveTypePipe],
  templateUrl: './leave-cards.component.html',
  styleUrl: './leave-cards.component.scss',
  host: { style: 'display: contents' }
})
export class LeaveCardsComponent {
  ts = inject(TranslationService);

  items = input<LeaveRow[]>([]);
  loading = input(false);

  view = output<LeaveRow>();
}
