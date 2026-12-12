import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Employee } from '../../../core/models';
import { TranslationService } from '../../../core/services/translation.service';

/**
 * HR sets a new password for an employee (forgotten password, locked out, or an
 * account added from the clinic sheet whose password nobody knows).
 * The parent does the request.
 */
@Component({
  selector: 'app-employee-reset-password-modal',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './employee-reset-password-modal.component.html',
  host: { style: 'display: contents' }
})
export class EmployeeResetPasswordModalComponent {
  ts = inject(TranslationService);

  employee = input.required<Employee>();
  saving = input(false);

  save = output<string>();
  closed = output<void>();

  password = signal('');
  showPassword = signal(false);

  /** Same rules as the API: at least 8 characters and one digit. */
  isValid(): boolean {
    const p = this.password();
    return p.length >= 8 && /[0-9]/.test(p);
  }

  /** Fills a random 10-character password HR can read out to the employee. */
  generate() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
    const digits = '23456789';
    const pick = (set: string) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length];
    let p = '';
    for (let i = 0; i < 7; i++) p += pick(chars);
    for (let i = 0; i < 3; i++) p += pick(digits);
    this.password.set(p);
    this.showPassword.set(true);
  }

  submit() {
    if (this.isValid() && !this.saving()) this.save.emit(this.password());
  }

  onBackdropClick(event: MouseEvent) {
    if ((event.target as HTMLElement).classList.contains('modal') && !this.saving()) this.closed.emit();
  }
}
