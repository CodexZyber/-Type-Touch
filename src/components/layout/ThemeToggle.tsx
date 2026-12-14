'use client';

import { useEffect, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { DARK_QUERY, THEME_KEY } from './theme';

export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const manual = useRef(false);

  function apply(enabled: boolean) {
    document.documentElement.classList.toggle('dark', enabled);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', enabled ? '#0b1020' : '#4338ca');
    setDark(enabled);
  }

  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    try {
      const saved = localStorage.getItem(THEME_KEY);
      manual.current = saved === 'dark' || saved === 'light';
    } catch { /* Private browsing may block storage. */ }
    apply(document.documentElement.classList.contains('dark'));

    const systemChanged = () => {
      if (!manual.current) apply(media.matches);
    };
    const storageChanged = (event: StorageEvent) => {
      if (event.key !== THEME_KEY && event.key !== null) return;
      manual.current = event.newValue === 'dark' || event.newValue === 'light';
      apply(manual.current ? event.newValue === 'dark' : media.matches);
    };
    media.addEventListener('change', systemChanged);
    window.addEventListener('storage', storageChanged);
    return () => {
      media.removeEventListener('change', systemChanged);
      window.removeEventListener('storage', storageChanged);
    };
  }, []);

  function toggle() {
    manual.current = true;
    const enabled = !document.documentElement.classList.contains('dark');
    apply(enabled);
    try {
      localStorage.setItem(THEME_KEY, enabled ? 'dark' : 'light');
    } catch { /* The in-page toggle still works without storage. */ }
  }

  return (
    <button
      type="button"
      aria-label="Dark mode"
      aria-pressed={dark}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="grid place-items-center w-9 h-9 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300 hover:text-indigo-700 focus-visible:outline-indigo-600"
      onPointerDown={event => {
        if (document.activeElement instanceof HTMLTextAreaElement) event.preventDefault();
      }}
      onClick={toggle}
    >
      <Moon size={17} className="dark:hidden" aria-hidden />
      <Sun size={18} className="hidden dark:block text-amber-600" aria-hidden />
    </button>
  );
}
