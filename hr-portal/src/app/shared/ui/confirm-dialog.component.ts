import { Component, ElementRef, HostListener, effect, inject, viewChild } from '@angular/core';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { TranslationService } from '../../core/services/translation.service';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  template: `
    @if (dialog.current(); as req) {
      <div class="cd-backdrop" (click)="dialog.close(false)"></div>
      <div
        #panel
        class="cd-panel"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="cd-title"
        aria-describedby="cd-message"
        [class.cd-danger]="req.danger">
        <div class="cd-icon" aria-hidden="true">
          <i class="fas" [class.fa-trash-alt]="req.danger" [class.fa-question]="!req.danger"></i>
        </div>

        <h2 id="cd-title" class="cd-title">
          {{ req.title || (req.danger ? ts.t().dialog.deleteTitle : ts.t().dialog.confirmTitle) }}
        </h2>
        <p id="cd-message" class="cd-message">
          {{ req.message }}
          @if (req.danger) {
            <span class="cd-note">{{ ts.t().dialog.cannotUndo }}</span>
          }
        </p>

        <div class="cd-actions">
          <!-- Cancel gets initial focus so Enter on a destructive dialog doesn't delete by accident. -->
          <button #cancelBtn type="button" class="btn btn-light cd-btn" (click)="dialog.close(false)">
            {{ req.cancelText || ts.t().dialog.cancel }}
          </button>
          <button
            type="button"
            class="btn cd-btn"
            [class.btn-danger]="req.danger"
            [class.btn-primary]="!req.danger"
            (click)="dialog.close(true)">
            {{ req.confirmText || (req.danger ? ts.t().dialog.delete : ts.t().dialog.confirm) }}
          </button>
        </div>
      </div>
    }
  `,
  styles: [`
    .cd-backdrop {
      position: fixed;
      inset: 0;
      z-index: 10000;
      background: rgba(15, 23, 42, 0.45);
      backdrop-filter: blur(2px);
      animation: cd-fade 0.15s ease-out;
    }
    .cd-panel {
      position: fixed;
      z-index: 10001;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: min(420px, calc(100vw - 32px));
      padding: 28px 24px 20px;
      border-radius: var(--card-radius, 14px);
      background: var(--bg-surface, #fff);
      color: var(--text-primary, #0f172a);
      border: 1px solid var(--border-color, #e2e8f0);
      box-shadow: 0 24px 48px rgba(15, 23, 42, 0.2);
      text-align: center;
      animation: cd-pop 0.18s cubic-bezier(0.2, 0.8, 0.2, 1);
    }
    .cd-icon {
      width: 52px;
      height: 52px;
      margin: 0 auto 14px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      font-size: 1.25rem;
      color: var(--primary, #4f46e5);
      background: var(--primary-subtle, rgba(79, 70, 229, 0.1));
    }
    .cd-danger .cd-icon {
      color: var(--danger, #ef4444);
      background: var(--danger-bg, #fef2f2);
    }
    .cd-title {
      font-size: 1.15rem;
      font-weight: 700;
      margin: 0 0 8px;
    }
    .cd-message {
      margin: 0 0 22px;
      color: var(--text-secondary, #475569);
      line-height: 1.6;
    }
    .cd-note {
      display: block;
      margin-top: 4px;
      font-size: 0.85rem;
      color: var(--text-muted, #94a3b8);
    }
    .cd-actions {
      display: flex;
      gap: 10px;
    }
    .cd-btn {
      flex: 1;
      border-radius: var(--radius-sm, 8px);
      padding: 10px 16px;
      font-weight: 600;
    }
    @keyframes cd-fade { from { opacity: 0; } }
    @keyframes cd-pop { from { opacity: 0; transform: translate(-50%, -46%) scale(0.97); } }
    @media (prefers-reduced-motion: reduce) {
      .cd-backdrop, .cd-panel { animation: none; }
    }
  `]
})
export class ConfirmDialogComponent {
  dialog = inject(ConfirmDialogService);
  ts = inject(TranslationService);

  private panel = viewChild<ElementRef<HTMLElement>>('panel');
  private cancelBtn = viewChild<ElementRef<HTMLButtonElement>>('cancelBtn');
  private returnFocusTo: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const open = !!this.dialog.current();
      const cancel = this.cancelBtn();
      if (open && cancel) {
        // Remember where focus was, so it goes back there when the dialog closes.
        this.returnFocusTo ??= document.activeElement as HTMLElement | null;
        cancel.nativeElement.focus();
      } else if (!open && this.returnFocusTo) {
        this.returnFocusTo.focus?.();
        this.returnFocusTo = null;
      }
    });
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent) {
    if (!this.dialog.current()) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      this.dialog.close(false);
      return;
    }

    // Keep Tab focus inside the dialog.
    if (event.key === 'Tab') {
      const panel = this.panel()?.nativeElement;
      if (!panel) return;
      const buttons = Array.from(panel.querySelectorAll<HTMLElement>('button'));
      if (buttons.length === 0) return;
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }
}
