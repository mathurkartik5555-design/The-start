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
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'coral':
        return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
      case 'zinc':
        return 'bg-zinc-800/80 text-zinc-300 border-zinc-700/60';
      default:
        return 'bg-zinc-800/60 text-zinc-400 border-zinc-700/40';
    }
  };

  return (
    <div
      className={`rounded-xl bg-[#121217] border border-zinc-800/60 overflow-hidden transition-all duration-200 ${className}`}
    >
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-zinc-800/30 transition-colors cursor-pointer group"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {icon && <span className="text-zinc-400 flex-shrink-0">{icon}</span>}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-zinc-200 group-hover:text-white transition-colors truncate">
                {title}
              </span>
              {badge !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-medium border ${getBadgeStyle()}`}
                >
                  {badge}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-[11px] text-zinc-500 truncate mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0 ml-3">
          {headerRight && <div onClick={(e) => e.stopPropagation()}>{headerRight}</div>}
          <span
            className={`p-1 rounded-md text-zinc-400 group-hover:text-zinc-200 hover:bg-zinc-800 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-zinc-200' : ''
            }`}
          >
            <ChevronDown className="w-4 h-4" />
          </span>
        </div>
      </button>

      {isOpen && (
        <div className="px-4 pb-4 pt-1 border-t border-zinc-800/40">
          {children}
        </div>
      )}
    </div>
  );
}
