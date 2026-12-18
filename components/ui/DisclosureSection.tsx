'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface DisclosureSectionProps {
  title: string;
  subtitle?: string;
  badge?: string | number;
  badgeVariant?: 'default' | 'sage' | 'coral' | 'zinc';
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
  headerRight?: React.ReactNode;
}

export default function DisclosureSection({
  title,
  subtitle,
  badge,
  badgeVariant = 'default',
  icon,
  defaultOpen = false,
  children,
  className = '',
  headerRight,
}: DisclosureSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  const getBadgeStyle = () => {
    switch (badgeVariant) {
      case 'sage':
        return 'bg-[var(--status-positive-bg)] text-[var(--status-positive)] border-[var(--status-positive-border)]';
      case 'coral':
        return 'bg-[var(--status-negative-bg)] text-[var(--status-negative)] border-[var(--status-negative-border)]';
      case 'zinc':
      default:
        return 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]';
    }
  };

  return (
    <div
      className={`rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden transition-[border-color,background-color] duration-150 ease-[var(--ease-out)] ${className}`}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[var(--bg-surface-subtle)] transition-[transform,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100 cursor-pointer group"
      >
        <div className="flex items-center gap-3 min-w-0">
          {icon && <span className="text-[var(--text-muted)] flex-shrink-0">{icon}</span>}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-medium text-[var(--text-primary)] transition-colors duration-150 truncate">
                {title}
              </span>
              {badge !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono font-medium tabular-nums border ${getBadgeStyle()}`}
                >
                  {badge}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-xs text-[var(--text-muted)] truncate mt-1">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0 ml-3">
          {headerRight && <div onClick={(e) => e.stopPropagation()}>{headerRight}</div>}
          <span
            className={`p-1 rounded-md text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:bg-[var(--bg-surface-hover)] transition-[transform,color,background-color] duration-150 ease-[var(--ease-out)] motion-reduce:transition-none ${
              isOpen ? 'rotate-180 text-[var(--text-primary)]' : ''
            }`}
          >
            <ChevronDown className="w-4 h-4" strokeWidth={1.6} />
          </span>
        </div>
      </button>

      {isOpen && (
        <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline-subtle)] bg-[var(--bg-surface-subtle)]/50">
          {children}
        </div>
      )}
    </div>
  );
}
