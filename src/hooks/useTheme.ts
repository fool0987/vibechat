import { useEffect } from 'react';
import type { ThemeMode } from '../types';

export function useApplyTheme(theme: ThemeMode, accentColor: string) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light', 'neon');
    root.classList.add(theme);
    root.style.setProperty('--vibe-accent', accentColor);
    root.style.setProperty('--vibe-accent-soft', `${accentColor}24`);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'light' ? '#f6f7fb' : theme === 'neon' ? '#060510' : '#0b0b12'
      );
    }
  }, [theme, accentColor]);
}
