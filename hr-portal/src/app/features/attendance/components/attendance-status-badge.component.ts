import { Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { TranslationService } from '../../../core/services/translation.service';
import { ResolvedStatus } from '../attendance.util';

/** Coloured badge for a resolved attendance status. */
@Component({
  selector: 'app-attendance-status-badge',
  standalone: true,
  host: { style: 'display: contents' },
  template: `
    @switch (shown()) {
      @case ('onLeave') {
        <span class="hr-badge badge-info"><i class="fas fa-plane-departure"></i> {{ ts.t().attendance.onLeave }}</span>
      }
      @case ('weekend') {
        <span class="hr-badge badge-neutral"><i class="fas fa-couch"></i> {{ ts.t().attendance.weekend }}</span>
      }
      @case ('present') {
        <span class="hr-badge badge-success"><i class="fas fa-check-circle"></i> {{ ts.t().attendance.present }}</span>
      }
      @case ('late') {
        <span class="hr-badge badge-warning"><i class="fas fa-clock"></i> {{ ts.t().attendance.late }}</span>
      }
      @default {
        <span class="hr-badge badge-danger"><i class="fas fa-times-circle"></i> {{ ts.t().attendance.absent }}</span>
      }
    }
  `
})
export class AttendanceStatusBadgeComponent {
  ts = inject(TranslationService);
  status = input.required<ResolvedStatus>();
  /** The employee timesheet has no weekend badge and shows those days as absent. */
  weekendAsAbsent = input(false, { transform: booleanAttribute });
  shown = computed(() => (this.weekendAsAbsent() && this.status() === 'weekend' ? 'absent' : this.status()));
}
