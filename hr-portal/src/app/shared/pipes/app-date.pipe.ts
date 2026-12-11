import { Pipe, PipeTransform, inject } from '@angular/core';
import { formatDate } from '@angular/common';
import { TranslationService } from '../../core/services/translation.service';

/**
 * Like Angular's `date` pipe, but in the UI language (month and day names in
 * Arabic when the UI is Arabic). Same formats: `{{ d | appDate:'mediumDate' }}`.
 * Impure so it re-renders when the language changes.
 */
@Pipe({ name: 'appDate', standalone: true, pure: false })
export class AppDatePipe implements PipeTransform {
  private ts = inject(TranslationService);

  transform(value: string | number | Date | null | undefined, format = 'mediumDate'): string | null {
    if (value === null || value === undefined || value === '') return null;
    return formatDate(value, format, this.ts.isRtl() ? 'ar' : 'en-US');
  }
}
