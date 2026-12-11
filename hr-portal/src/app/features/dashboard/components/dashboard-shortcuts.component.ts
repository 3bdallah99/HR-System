import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslationService } from '../../../core/services/translation.service';

/** HR quick links and the tardiness-rule callout. */
@Component({
  selector: 'app-dashboard-shortcuts',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard-shortcuts.component.html',
  styleUrl: './dashboard-shortcuts.component.scss',
  // The host is the grid column, so Bootstrap's `.row > *` gutters apply to it.
  host: { class: 'col-12 col-lg-4' }
})
export class DashboardShortcutsComponent {
  ts = inject(TranslationService);
}
