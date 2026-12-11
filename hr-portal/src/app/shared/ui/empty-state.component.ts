import { Component, input } from '@angular/core';

/**
 * "Nothing here" placeholder for lists and tables.
 *   <app-empty-state icon="fa-users" [title]="..." [message]="..." />
 * Put action buttons inside the tag; they are shown under the text.
 */
@Component({
  selector: 'app-empty-state',
  standalone: true,
  template: `
    <div class="es" [class.es-compact]="compact()" role="status">
      @if (icon()) {
        <div class="es-icon" [class.es-success]="tone() === 'success'" aria-hidden="true">
          <i class="fas" [class]="icon()"></i>
        </div>
      }
      @if (title()) {
        <h3 class="es-title">{{ title() }}</h3>
      }
      @if (message()) {
        <p class="es-message">{{ message() }}</p>
      }
      <div class="es-actions"><ng-content /></div>
    </div>
  `,
  styles: [`
    .es {
      text-align: center;
      padding: 3rem 1.5rem;
    }
    .es-compact {
      padding: 1.25rem 1rem;
    }
    .es-icon {
      width: 72px;
      height: 72px;
      margin: 0 auto 1rem;
      border-radius: 50%;
      display: grid;
      place-items: center;
      font-size: 1.75rem;
      color: var(--text-muted);
      background: var(--bg-muted);
    }
    .es-compact .es-icon {
      width: 48px;
      height: 48px;
      font-size: 1.15rem;
      margin-bottom: 0.6rem;
    }
    .es-icon.es-success {
      color: var(--success);
      background: var(--success-bg);
    }
    .es-title {
      font-size: 1.05rem;
      font-weight: 700;
      color: var(--text-primary);
      margin: 0 0 0.35rem;
    }
    .es-message {
      max-width: 420px;
      margin: 0 auto;
      font-size: 0.88rem;
      color: var(--text-secondary);
    }
    .es-actions:empty {
      display: none;
    }
    .es-actions {
      margin-top: 1rem;
      display: flex;
      gap: 0.5rem;
      justify-content: center;
    }
  `]
})
export class EmptyStateComponent {
  /** Font Awesome icon class, e.g. "fa-users". */
  icon = input<string>('');
  title = input<string>('');
  message = input<string>('');
  tone = input<'muted' | 'success'>('muted');
  /** Smaller version for side panels and cards. */
  compact = input(false);
}
