import { Injectable, signal } from '@angular/core';

export interface ConfirmOptions {
  /** Main question, e.g. "Delete this employee?" */
  message: string;
  /** Heading; defaults to the generic "Are you sure?" text. */
  title?: string;
  /** Text of the confirming button; defaults to "Confirm" (or "Delete" when `danger`). */
  confirmText?: string;
  cancelText?: string;
  /** Red styling and a "cannot be undone" note, for destructive actions. */
  danger?: boolean;
}

export interface ConfirmRequest extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

/**
 * Themed, translated replacement for window.confirm().
 * Usage: `if (await this.confirmDialog.confirm({ message, danger: true })) { ... }`
 * Rendered by <app-confirm-dialog />, which is mounted once in AppComponent.
 */
@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  readonly current = signal<ConfirmRequest | null>(null);

  confirm(options: ConfirmOptions): Promise<boolean> {
    // If a dialog is somehow already open, treat it as cancelled.
    this.current()?.resolve(false);

    return new Promise<boolean>(resolve => {
      this.current.set({ ...options, resolve });
    });
  }

  close(confirmed: boolean) {
    const request = this.current();
    if (!request) return;
    this.current.set(null);
    request.resolve(confirmed);
  }
}
