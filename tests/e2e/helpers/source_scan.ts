import fs from 'node:fs';
import path from 'node:path';

function readProjectFile(relPath: string): string {
  const fullPath = path.resolve(process.cwd(), relPath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing expected project file: ${relPath}`);
  }
  return fs.readFileSync(fullPath, 'utf-8');
}

export interface StaticScanFinding {
  file: string;
  pattern: string;
  matched: boolean;
}

export function stripTsComments(source: string): string {
  let out = '';
  let i = 0;
  const len = source.length;

  while (i < len) {
    const ch = source[i];
    const next = i + 1 < len ? source[i + 1] : '';
    const prev = i > 0 ? source[i - 1] : '';

    // Preserve string and template literals
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      out += ch;
      i++;
      while (i < len) {
        const c = source[i];
        out += c;
        if (c === '\\' && i + 1 < len) {
          out += source[i + 1];
          i += 2;
          continue;
        }
        if (c === quote) {
          i++;
          break;
        }
        if ((quote === "'" || quote === '"') && c === '\n') {
          i++;
          break;
        }
        i++;
      }
      continue;
    }

    // Strip block comments /* ... */
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < len && !(source[i] === '*' && i + 1 < len && source[i + 1] === '/')) {
        if (source[i] === '\n') out += '\n';
        i++;
      }
      if (i < len) i += 2;
      out += ' ';
      continue;
    }

    // Strip line comments // ... (avoid URLs / escaped regex \/)
    if (ch === '/' && next === '/' && prev !== ':' && prev !== '\\') {
      i += 2;
      while (i < len && source[i] !== '\n') {
        i++;
      }
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

function scanPatterns(relPath: string, patterns: readonly (string | RegExp)[]): StaticScanFinding[] {
  const content = stripTsComments(readProjectFile(relPath));
  const lower = content.toLowerCase();
  return patterns.map((p) => {
    const matched = typeof p === 'string' ? lower.includes(p.toLowerCase()) : p.test(content);
    return {
      file: relPath,
      pattern: String(p),
      matched,
    };
  });
}

export function assertNoPatternMatches(findings: StaticScanFinding[], context: string): void {
  const hits = findings.filter((f) => f.matched);
  if (hits.length > 0) {
    const summary = hits.map((h) => `${h.file} matched ${h.pattern}`).join('; ');
    throw new Error(`[Static Regression] ${context}: ${summary}`);
  }
}

export function scanR1StaticUiFiles(): StaticScanFinding[] {
  const findings: StaticScanFinding[] = [];
  findings.push(
    ...scanPatterns('components/CompanySearchBar.tsx', [
      'instant dossier',
      'POPULAR_INDIAN_STOCKS',
      'quickPillStocks',
    ])
  );
  findings.push(
    ...scanPatterns('components/CommandPalette.tsx', [
      'POPULAR_INDIAN_STOCKS',
      "currentTicker = 'ITC'",
    ])
  );
  findings.push(
    ...scanPatterns('components/LandingHero.tsx', [
      'Try: ITC Ltd Audit',
      'Try: Reliance Flow',
      'Try: Trent Retail Model',
      'Forensic Screener',
      'Institutional Radar',
      'Multi-Segment AI',
      '8 / 9 (Pristine)',
      '6.42 (Safe Zone)',
      'showQuickLookups={true}',
    ])
  );
  findings.push(
    ...scanPatterns('components/ComparisonModal.tsx', [
      'POPULAR_INDIAN_STOCKS',
      'popularComparisons',
      'Popular Rivalry Duels',
    ])
  );
  return findings;
}

export function scanGovernanceHardcodes(): StaticScanFinding[] {
  return scanPatterns('components/tabs/GovernanceTab.tsx', [
    'Grade: AAA (Fortress Quality)',
    /(?:>|&gt;)90%\s*CFO\s*\/\s*PAT/i,
    '0.00% Pledged',
    /ROCE\s*(?:>>|&gt;&gt;)\s*WACC\s*Spread/i,
  ]);
}

export function scanAnalyzePromptPlaceholders(): StaticScanFinding[] {
  return scanPatterns('app/api/analyze/route.ts', [
    "'₹... Cr'",
    "'+...%'",
    "'...%'",
    "'...x'",
    "'Audited Annual'",
    "auditedFundamentals?.marketCap || 'Audited'",
  ]);
}

export function scanSentimentStaticFabrication(): StaticScanFinding[] {
  return [
    ...scanPatterns('app/api/sentiment/route.ts', [
      'POPULAR_INDIAN_STOCKS',
      'synthesizePlatformItems',
      'remains an institutional favorite',
      'item?id=38000000',
      '-stock.html',
    ]),
    ...scanPatterns('lib/sentiment-mapper.ts', ['POPULAR_INDIAN_STOCKS']),
  ];
}

export function scanNormalizationAndExportDefaults(): StaticScanFinding[] {
  return [
    ...scanPatterns('lib/normalize-analysis.ts', [
      /asString\([^)]*,\s*'—'\)/,
      /asString\(src\.marketCapCategory,\s*'Large Cap'\)/,
    ]),
    ...scanPatterns('lib/export-helpers.ts', [
      /(peRatio|pbRatio)[^}\n]*\}x/,
    ]),
  ];
}
