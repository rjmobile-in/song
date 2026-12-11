import { useCallback, useEffect, useState } from 'react';
import type React from 'react';

export type ThemeMode = 'dark' | 'light';

const STORAGE_KEY = 'rj-mobile-theme';

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0B0D2A' : '#F8F9FC');
    }
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(
    (originEvent?: React.MouseEvent<HTMLElement>) => {
      const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
      const root = document.documentElement;

      if (originEvent) {
        root.style.setProperty('--theme-x', `${originEvent.clientX}px`);
        root.style.setProperty('--theme-y', `${originEvent.clientY}px`);
      }

      const docWithTransition = document as Document & {
        startViewTransition?: (cb: () => void) => void;
      };
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (docWithTransition.startViewTransition && !prefersReduced) {
        docWithTransition.startViewTransition(() => {
          setTheme(next);
        });
      } else {
        setTheme(next);
      }
    },
    [theme]
  );

  return { theme, toggleTheme };
}
