import React from 'react';

/**
 * Parses and formats parenthetical strings (e.g., "(as of Aug 2024)", "(TTM)", "(Zero Debt)", "(LTM)", "(E)")
 * in a subtle, ultra-compact monospace micro-font (text-[10px] text-zinc-500 font-mono)
 * to enhance visual hierarchy and readability.
 */
export function formatParentheses(text: string | undefined | null): React.ReactNode {
  if (!text) return '';

  const parts = text.split(/(\([^)]+\))/g);

  if (parts.length === 1) {
    return text;
  }

  return parts.map((part, index) => {
    if (part.startsWith('(') && part.endsWith(')')) {
      return React.createElement(
        'span',
        {
          key: index,
          className: 'text-[10px] text-zinc-500 font-normal font-mono ml-1 tracking-tight inline-block',
        },
        part
      );
    }
    return part;
  });
}
