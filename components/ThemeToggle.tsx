'use client';

import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/lib/theme';

export interface ThemeToggleProps {
  className?: string;
}

export default function ThemeToggle({ className = '' }: ThemeToggleProps) {
  const { theme, mounted, toggleTheme } = useTheme();
  const isDark = mounted ? theme === 'dark' : true;

  return (
    <button
      id="theme-toggle-btn"
      type="button"
      onClick={toggleTheme}
      aria-label={
        mounted
          ? isDark
            ? 'Switch to light theme'
            : 'Switch to dark theme'
          : 'Toggle color theme'
      }
      aria-pressed={mounted ? !isDark : false}
      title={mounted ? (isDark ? 'Switch to light theme (⌘⇧L)' : 'Switch to dark theme (⌘⇧L)') : 'Toggle color theme'}
      className={`inline-flex items-center justify-center h-10 w-10 sm:h-9 sm:w-9 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] hover:border-[var(--border-hairline-strong)] transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${className}`}
    >
      {mounted ? (
        isDark ? (
          <Sun className="w-4 h-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
        ) : (
          <Moon className="w-4 h-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
        )
      ) : (
        <Sun className="w-4 h-4 shrink-0 opacity-70" strokeWidth={1.6} aria-hidden="true" />
      )}
    </button>
  );
}
