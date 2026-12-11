import { Pipe, PipeTransform, inject } from '@angular/core';
import { TranslationService } from '../../core/services/translation.service';

@Pipe({ name: 'translate', standalone: true, pure: false })
export class TranslatePipe implements PipeTransform {
  private ts = inject(TranslationService);
  
  transform(key: string): string {
    const keys = key.split('.');
    let result: unknown = this.ts.t();
    for (const k of keys) {
      result = result && typeof result === 'object' ? (result as Record<string, unknown>)[k] : undefined;
    }
    return typeof result === 'string' && result ? result : key;
  }
}
