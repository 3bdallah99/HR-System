import { Pipe, PipeTransform, inject } from '@angular/core';
import { TranslationService } from '../../core/services/translation.service';

/**
 * Translated label for a leave type coming from the API:
 * `{{ leave.leaveType | leaveType }}` → "Annual" / "سنوية".
 * The backend enum is Sick, Vacation, Unpaid, Casual.
 */
@Pipe({ name: 'leaveType', standalone: true, pure: false })
export class LeaveTypePipe implements PipeTransform {
  private ts = inject(TranslationService);

  transform(type: string | null | undefined): string {
    const l = this.ts.t().leaves;
    switch ((type ?? '').toLowerCase()) {
      case 'vacation':
      case 'annual': return l.annual;
      case 'sick': return l.sick;
      case 'casual': return l.casual;
      case 'unpaid': return l.unpaid;
      default: return type ?? '';
    }
  }
}
