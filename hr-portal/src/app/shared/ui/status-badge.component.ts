import { Component, computed, inject, input } from '@angular/core';
import { TranslationService } from '../../core/services/translation.service';

type Tone = 'success' | 'warning' | 'danger' | 'neutral';

/**
 * One place that decides the color and translated label of a status.
 *   <app-status-badge [status]="leave.status" />      Pending / Approved / Rejected
 *   <app-status-badge [status]="employee.isActive" />  true = Active, false = Inactive
 */
@Component({
  selector: 'app-status-badge',
  standalone: true,
  template: `
    <span class="sb" [class]="'sb sb-' + info().tone + ' sb-' + size()">
      @if (showIcon()) {
        <i class="fas" [class]="info().icon" aria-hidden="true"></i>
      }
      {{ info().label }}
    </span>
  `,
  styles: [`
    .sb {
      display: inline-flex;
      align-items: center;
      gap: 0.35em;
      border-radius: 999px;
      font-weight: 600;
      line-height: 1;
      white-space: nowrap;
      border: 1px solid transparent;
    }
    .sb-sm { font-size: 0.7rem; padding: 0.3em 0.65em; }
    .sb-md { font-size: 0.8rem; padding: 0.45em 0.9em; }
    .sb-lg { font-size: 0.95rem; padding: 0.55em 1.1em; }
    .sb-success { color: var(--success-text); background: var(--success-bg); border-color: var(--success-border); }
    .sb-warning { color: var(--warning-text); background: var(--warning-bg); border-color: var(--warning-border); }
    .sb-danger  { color: var(--danger-text);  background: var(--danger-bg);  border-color: var(--danger-border); }
    .sb-neutral { color: var(--neutral-text); background: var(--neutral-bg); border-color: var(--neutral-border); }
  `]
})
export class StatusBadgeComponent {
  private ts = inject(TranslationService);

  status = input.required<string | boolean | null | undefined>();
  size = input<'sm' | 'md' | 'lg'>('md');
  showIcon = input(false);

  info = computed<{ tone: Tone; label: string; icon: string }>(() => {
    const t = this.ts.t();
    const s = this.status();

    if (s === true || s === 'Active') return { tone: 'success', label: t.employees.active, icon: 'fa-circle-check' };
    if (s === false || s === 'Inactive') return { tone: 'danger', label: t.employees.inactive, icon: 'fa-circle-xmark' };

    switch (s) {
      case 'Approved': return { tone: 'success', label: t.leaves.approved, icon: 'fa-check-circle' };
      case 'Rejected': return { tone: 'danger', label: t.leaves.rejected, icon: 'fa-times-circle' };
      case 'Pending': return { tone: 'warning', label: t.leaves.pending, icon: 'fa-clock' };
      default: return { tone: 'neutral', label: String(s ?? '-'), icon: 'fa-circle' };
    }
  });
}
