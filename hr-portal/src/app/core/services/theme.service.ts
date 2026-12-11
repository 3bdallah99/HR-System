import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';

export type ThemePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'hr_theme';

/**
 * Single source of truth for light/dark mode, used by the header toggle and the
 * Settings page. The choice is saved in localStorage; until the user picks one,
 * the app follows the operating system and reacts when it changes.
 * index.html applies the saved theme before Angular boots, to avoid a flash.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private document = inject(DOCUMENT);
  private media = window.matchMedia?.('(prefers-color-scheme: dark)');
  private systemDark = signal(this.media?.matches ?? false);

  readonly preference = signal<ThemePreference>(this.readStored());
  readonly isDark = computed(() => {
    const pref = this.preference();
    return pref === 'system' ? this.systemDark() : pref === 'dark';
  });

  constructor() {
    this.media?.addEventListener('change', e => this.systemDark.set(e.matches));

    effect(() => {
      const root = this.document.documentElement;
      root.setAttribute('data-theme', this.isDark() ? 'dark' : 'light');
      // Bootstrap 5.3's own dark mode (form arrows, close buttons, switches).
      root.setAttribute('data-bs-theme', this.isDark() ? 'dark' : 'light');
      root.style.colorScheme = this.isDark() ? 'dark' : 'light';
    });
  }

  setPreference(pref: ThemePreference) {
    this.preference.set(pref);
    if (pref === 'system') {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, pref);
    }
  }

  /** Switches to the opposite of what is on screen now, and remembers it. */
  toggle() {
    this.setPreference(this.isDark() ? 'light' : 'dark');
  }

  private readStored(): ThemePreference {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  }
}
