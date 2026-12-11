import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title?: string;
  /** True for the interceptor's generic HTTP error toast (no page-specific wording). */
  generic?: boolean;
}

interface PendingHttpError {
  timer: ReturnType<typeof setTimeout>;
  message: string;
  title: string;
  /** The server's own explanation, if it sent one. */
  detail: string | null;
}

const TOAST_DURATION_MS = 4500;

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  private counter = 0;
  private pendingHttpError: PendingHttpError | null = null;
  toasts = signal<Toast[]>([]);

  show(message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info', title?: string) {
    // A component reporting the same failure the HTTP interceptor just reported:
    // show ONE toast, using the component's wording as the title and the
    // server's explanation (when it differs) as the body.
    if (type === 'error' && this.pendingHttpError) {
      const pending = this.pendingHttpError;
      clearTimeout(pending.timer);
      this.pendingHttpError = null;

      if (pending.detail && pending.detail !== message && !title) {
        title = message;
        message = pending.detail;
      }
    }

    this.add({ message, type, title });
  }

  /**
   * Used by the HTTP error interceptor. The toast is held for one tick: if the
   * calling component shows its own error toast for this failure (its error
   * callback runs synchronously right after the interceptor), the two are merged
   * into one. Otherwise this toast is shown on its own, so no failure is silent.
   */
  reportHttpError(message: string, title: string, detail: string | null) {
    const previous = this.pendingHttpError;
    if (previous) {
      clearTimeout(previous.timer);
      // Several requests failing together for the same reason (e.g. server down)
      // collapse into one toast; a different failure is still shown.
      if (previous.message !== message) {
        this.add({ message: previous.message, type: 'error', title: previous.title, generic: true });
      }
    }

    const timer = setTimeout(() => {
      this.pendingHttpError = null;
      this.add({ message, type: 'error', title, generic: true });
    }, 0);
    this.pendingHttpError = { timer, message, title, detail };
  }

  success(message: string, title = 'Success') {
    this.show(message, 'success', title);
  }

  error(message: string, title = 'Error') {
    this.show(message, 'error', title);
  }

  warning(message: string, title = 'Warning') {
    this.show(message, 'warning', title);
  }

  info(message: string, title = 'Information') {
    this.show(message, 'info', title);
  }

  remove(id: number) {
    this.toasts.update(current => current.filter(t => t.id !== id));
  }

  private add(toast: Omit<Toast, 'id'>) {
    // Never stack two error toasts saying the same thing. Keep the one with
    // page-specific wording over the interceptor's generic one.
    if (toast.type === 'error') {
      const same = this.toasts().find(t => t.type === 'error' && t.message === toast.message);
      if (same) {
        if (toast.generic) return;
        this.remove(same.id);
      }
    }

    const id = ++this.counter;
    this.toasts.update(current => [...current, { ...toast, id }]);
    setTimeout(() => this.remove(id), TOAST_DURATION_MS);
  }
}
