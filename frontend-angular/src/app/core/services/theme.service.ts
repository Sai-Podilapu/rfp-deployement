import { Injectable, signal, computed } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  theme = signal<'dark' | 'light'>('dark');
  isDark = computed(() => this.theme() === 'dark');
  isLight = computed(() => this.theme() === 'light');

  init(): void {
    const savedTheme = localStorage.getItem('rfp_prism_theme') as 'dark' | 'light';
    if (savedTheme) {
      this.theme.set(savedTheme);
    } else {
      const prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
      this.theme.set(prefersLight ? 'light' : 'dark');
    }
    this.applyTheme(this.theme());
  }

  toggle(): void {
    const nextTheme = this.theme() === 'dark' ? 'light' : 'dark';
    this.theme.set(nextTheme);
    localStorage.setItem('rfp_prism_theme', nextTheme);
    this.applyTheme(nextTheme);
  }

  toggleTheme(): void {
    this.toggle();
  }

  private applyTheme(theme: 'dark' | 'light'): void {
    document.documentElement.setAttribute('data-theme', theme);
    if (typeof document !== 'undefined' && document.body) {
      if (theme === 'light') {
        document.body.classList.add('light-theme');
      } else {
        document.body.classList.remove('light-theme');
      }
    }
  }
}
export default ThemeService;
