import { Component, computed, inject, input, output } from '@angular/core';
import { TranslationService } from '../../core/services/translation.service';

/**
 *   <app-paginator [page]="page()" [pageSize]="pageSize()" [total]="totalCount()" (pageChange)="goTo($event)" />
 * Hidden when everything fits on one page.
 */
@Component({
  selector: 'app-paginator',
  standalone: true,
  template: `
    @if (total() > 0) {
      <nav class="pg" [attr.aria-label]="ts.t().common.pagination">
        <span class="pg-info">
          {{ pageLabel() }}
          <span class="pg-dot" aria-hidden="true">·</span>
          {{ totalLabel() }}
        </span>

        @if (pages() > 1) {
          <div class="pg-controls">
            <button type="button" class="btn btn-sm btn-outline-secondary rounded-pill px-3"
                    [disabled]="page() <= 1" (click)="go(page() - 1)">
              <i class="fas" [class.fa-chevron-left]="!ts.isRtl()" [class.fa-chevron-right]="ts.isRtl()" aria-hidden="true"></i>
              {{ ts.t().common.previous }}
            </button>
            <span class="pg-current" aria-current="page">{{ page() }}</span>
            <button type="button" class="btn btn-sm btn-outline-secondary rounded-pill px-3"
                    [disabled]="page() >= pages()" (click)="go(page() + 1)">
              {{ ts.t().common.next }}
              <i class="fas" [class.fa-chevron-right]="!ts.isRtl()" [class.fa-chevron-left]="ts.isRtl()" aria-hidden="true"></i>
            </button>
          </div>
        }
      </nav>
    }
  `,
  styles: [`
    .pg {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.75rem;
      padding: 0.85rem 1rem;
      border-radius: var(--card-radius, 14px);
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
    }
    .pg-info { font-size: 0.85rem; color: var(--text-secondary); }
    .pg-dot { margin: 0 0.35rem; }
    .pg-controls { display: flex; align-items: center; gap: 0.5rem; }
    .pg-current {
      min-width: 32px;
      height: 32px;
      padding: 0 0.6rem;
      border-radius: 999px;
      display: inline-grid;
      place-items: center;
      font-weight: 700;
      font-size: 0.85rem;
      color: #fff;
      background: var(--primary);
    }
  `]
})
export class PaginatorComponent {
  ts = inject(TranslationService);

  page = input.required<number>();
  pageSize = input.required<number>();
  total = input.required<number>();
  pageChange = output<number>();

  pages = computed(() => Math.max(1, Math.ceil(this.total() / Math.max(1, this.pageSize()))));
  pageLabel = computed(() =>
    this.ts.t().common.pageOf.replace('{page}', String(this.page())).replace('{pages}', String(this.pages())),
  );
  totalLabel = computed(() => this.ts.t().common.totalItems.replace('{count}', String(this.total())));

  go(p: number) {
    if (p >= 1 && p <= this.pages() && p !== this.page()) this.pageChange.emit(p);
  }
}
