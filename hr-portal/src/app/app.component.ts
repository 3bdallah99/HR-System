import { Component, OnInit, inject } from '@angular/core';
import { ThemeService } from './core/services/theme.service';
import { RouterOutlet } from '@angular/router';
import { ToastContainerComponent } from './shared/ui/toast-container.component';
import { ConfirmDialogComponent } from './shared/ui/confirm-dialog.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ToastContainerComponent, ConfirmDialogComponent],
  template: `
    <router-outlet />
    <app-toast-container />
    <app-confirm-dialog />
  `
})
export class AppComponent implements OnInit {
  // Created here so the theme also applies on pages outside the main layout (e.g. login).
  private theme = inject(ThemeService);

  ngOnInit() {
    if (typeof window !== 'undefined') {
      window.addEventListener('wheel', () => {
        const active = document.activeElement as HTMLInputElement | null;
        if (active && active.tagName === 'INPUT' && active.type === 'number') {
          active.blur();
        }
      }, { passive: true });
    }
  }
}
