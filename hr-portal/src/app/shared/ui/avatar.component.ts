import { Component, computed, input } from '@angular/core';

const GRADIENTS = [
  'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
  'linear-gradient(135deg, #2563eb 0%, #06b6d4 100%)',
  'linear-gradient(135deg, #059669 0%, #10b981 100%)',
  'linear-gradient(135deg, #d97706 0%, #f59e0b 100%)',
  'linear-gradient(135deg, #dc2626 0%, #f43f5e 100%)',
  'linear-gradient(135deg, #7c3aed 0%, #c026d3 100%)',
];

/** Builds 1–2 letter initials from a name ("Mona Hassan" → "MH"). */
export function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/** The same person always gets the same color (picked from `seed`, usually their id). */
export function avatarGradient(seed: number | null | undefined): string {
  return GRADIENTS[Math.abs(seed ?? 0) % GRADIENTS.length];
}

/**
 *   <app-avatar [name]="employee.name" [seed]="employee.id" size="md" />
 */
@Component({
  selector: 'app-avatar',
  standalone: true,
  template: `
    <span class="av" [class]="'av av-' + size()" [style.background]="background()" [attr.title]="name()" aria-hidden="true">
      {{ initials() }}
    </span>
  `,
  styles: [`
    :host { display: inline-flex; flex-shrink: 0; }
    .av {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      font-weight: 700;
      letter-spacing: 0.02em;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
      user-select: none;
    }
    .av-sm { width: 32px; height: 32px; border-radius: 10px; font-size: 0.75rem; }
    .av-md { width: 48px; height: 48px; border-radius: 14px; font-size: 1.1rem; }
    .av-lg { width: 80px; height: 80px; border-radius: 22px; font-size: 1.75rem; }
  `]
})
export class AvatarComponent {
  name = input<string | null | undefined>('');
  seed = input<number | null | undefined>(0);
  size = input<'sm' | 'md' | 'lg'>('md');

  initials = computed(() => initialsOf(this.name()));
  background = computed(() => avatarGradient(this.seed()));
}
