'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface DisclosureSectionProps {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export default function DisclosureSection({
  title,
  defaultOpen = true,
  children,
}: DisclosureSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="rounded-2xl bg-[#0d0d12] border border-zinc-800 overflow-hidden shadow-sm">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full p-4 sm:p-5 flex items-center justify-between text-left text-sm sm:text-base font-bold text-white hover:bg-zinc-900/50 transition-colors cursor-pointer"
      >
        <span>{title}</span>
        {isOpen ? <ChevronUp className="w-4 h-4 text-zinc-400" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
      </button>
      {isOpen && <div className="p-4 sm:p-5 border-t border-zinc-800/80 bg-zinc-950/40">{children}</div>}
    </div>
  );
}
