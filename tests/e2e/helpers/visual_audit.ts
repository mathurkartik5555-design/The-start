import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { BrowserPageHandle, TestContext } from '../types';

const DEFAULT_TEAMWORK_SCREENSHOT_DIR =
  'C:\\Users\\Kartik\\.gemini\\antigravity\\brain\\4d909d57-6fe0-42e6-bd2f-c81cc3666f1a\\scratch\\.agents\\teamwork\\test_writer\\screenshots';

export function resolveScreenshotPath(ctx: TestContext, filename: string): string {
  const configured = ctx.config.screenshotDir || process.env.E2E_SCREENSHOT_DIR;
  let baseDir: string;
  if (configured && configured.trim()) {
    baseDir = configured.trim();
  } else if (fs.existsSync('C:\\Users\\Kartik\\.gemini\\antigravity\\brain\\4d909d57-6fe0-42e6-bd2f-c81cc3666f1a\\scratch')) {
    baseDir = DEFAULT_TEAMWORK_SCREENSHOT_DIR;
  } else {
    baseDir = path.join(ctx.tempDir, 'screenshots');
  }
  fs.mkdirSync(baseDir, { recursive: true });
  return path.join(baseDir, filename);
}

export function assertZeroRuntimeErrors(
  page: BrowserPageHandle,
  label: string,
  options: { allowExpectedStatusCodes?: number[] } = {}
): void {
  const consoleErrors = page.getConsoleErrors();
  const pageErrors = page.getPageErrors();
  const allowed = new Set(options.allowExpectedStatusCodes ?? []);
  const networkRecords = page.getNetworkResponses();

  const fiveXx = networkRecords.filter(
    (r) => typeof r.status === 'number' && r.status >= 500 && !allowed.has(r.status)
  );
  const failedNet = networkRecords.filter((r) => r.failed && !r.canceled);

  assert.deepEqual(consoleErrors, [], `${label}: unexpected console.error(s): ${consoleErrors.join(' | ')}`);
  assert.deepEqual(pageErrors, [], `${label}: unexpected uncaught page error(s): ${pageErrors.join(' | ')}`);
  assert.equal(
    fiveXx.length,
    0,
    `${label}: unexpected HTTP 5xx response(s): ${fiveXx.map((r) => `${r.method} ${r.url} -> ${r.status}`).join(' | ')}`
  );
  assert.equal(
    failedNet.length,
    0,
    `${label}: unexpected network failure(s): ${failedNet.map((r) => `${r.method} ${r.url} (${r.errorText})`).join(' | ')}`
  );
}

export interface ThemeDomSnapshot {
  theme: string;
  hasDarkClass: boolean;
  colorScheme: string;
  storedTheme: string | null;
  bodyBg: string;
  bodyColor: string;
  bodyBgLuminance: number;
}

export async function getThemeState(page: BrowserPageHandle): Promise<ThemeDomSnapshot> {
  return page.evaluate<ThemeDomSnapshot>(`(() => {
    function parseRgb(str) {
      const m = String(str || '').match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/i);
      if (!m) return [0, 0, 0, 1];
      return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1];
    }
    function relLum(rgb) {
      const toLin = (c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * toLin(rgb[0]) + 0.7152 * toLin(rgb[1]) + 0.0722 * toLin(rgb[2]);
    }
    const r = document.documentElement;
    const cs = getComputedStyle(document.body);
    let stored = null;
    try { stored = localStorage.getItem('financialist-theme'); } catch {}
    const bgRgb = parseRgb(cs.backgroundColor);
    return {
      theme: r.dataset.theme || '',
      hasDarkClass: r.classList.contains('dark'),
      colorScheme: r.style.colorScheme || getComputedStyle(r).colorScheme || '',
      storedTheme: stored,
      bodyBg: cs.backgroundColor,
      bodyColor: cs.color,
      bodyBgLuminance: relLum(bgRgb),
    };
  })()`);
}

export async function setThemeViaToggle(
  page: BrowserPageHandle,
  targetTheme: 'light' | 'dark'
): Promise<ThemeDomSnapshot> {
  const current = await getThemeState(page);
  if (current.theme !== targetTheme) {
    await page.click('#theme-toggle-btn');
    await page.waitFor(
      `document.documentElement.dataset.theme === ${JSON.stringify(targetTheme)}`,
      5_000,
      50
    );
    await new Promise((r) => setTimeout(r, 320));
  }

  const next = await getThemeState(page);
  assert.equal(next.theme, targetTheme, `Expected data-theme='${targetTheme}', got '${next.theme}'`);
  assert.equal(next.hasDarkClass, targetTheme === 'dark', `Expected .dark class=${targetTheme === 'dark'}`);
  assert.equal(next.storedTheme, targetTheme, `Expected localStorage financialist-theme='${targetTheme}'`);

  if (targetTheme === 'light') {
    assert.ok(
      next.bodyBgLuminance > 0.7,
      `Light mode body background luminance (${next.bodyBgLuminance.toFixed(3)}, ${next.bodyBg}) should be > 0.7`
    );
  } else {
    assert.ok(
      next.bodyBgLuminance < 0.15,
      `Dark mode body background luminance (${next.bodyBgLuminance.toFixed(3)}, ${next.bodyBg}) should be < 0.15`
    );
  }
  return next;
}

export interface ContrastViolation {
  tag: string;
  text: string;
  fg: string;
  bg: string;
  ratio: number;
}

export async function auditContrast(
  page: BrowserPageHandle,
  label: string,
  scopeSelector: string = 'body'
): Promise<void> {
  const violations = await page.evaluate<ContrastViolation[]>(`(() => {
    function parseRgba(str) {
      if (!str || str === 'transparent') return [0, 0, 0, 0];
      const m = String(str).match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/i);
      if (!m) return null;
      return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1];
    }
    function blend(fg, bg) {
      const a = fg[3];
      return [
        fg[0] * a + bg[0] * (1 - a),
        fg[1] * a + bg[1] * (1 - a),
        fg[2] * a + bg[2] * (1 - a),
        1,
      ];
    }
    function effectiveBg(el) {
      const chain = [];
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const bg = parseRgba(getComputedStyle(cur).backgroundColor);
        if (bg && bg[3] > 0) chain.push(bg);
        cur = cur.parentElement;
      }
      const rootTheme = document.documentElement.dataset.theme;
      let acc = rootTheme === 'light' ? [247, 247, 245, 1] : [9, 9, 11, 1];
      for (let i = chain.length - 1; i >= 0; i--) {
        acc = blend(chain[i], acc);
      }
      return acc;
    }
    function relLum(rgb) {
      const toLin = (c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * toLin(rgb[0]) + 0.7152 * toLin(rgb[1]) + 0.0722 * toLin(rgb[2]);
    }
    function contrast(a, b) {
      const l1 = relLum(a);
      const l2 = relLum(b);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    }

    const root = document.querySelector(${JSON.stringify(scopeSelector)}) || document.body;
    const candidates = Array.from(root.querySelectorAll('h1,h2,h3,p,span,td,th,button,a,label'));
    const out = [];
    for (const el of candidates) {
      if (el.closest('svg')) continue;
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
      if (el.classList.contains('sr-only')) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.5) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;

      // Only inspect elements that directly own non-whitespace text nodes
      let directText = '';
      for (const node of el.childNodes) {
        if (node.nodeType === 3) directText += node.textContent || '';
      }
      directText = directText.trim();
      if (!directText) continue;

      const fg = parseRgba(cs.color);
      if (!fg) continue;
      const bg = effectiveBg(el);
      const solidFg = fg[3] < 1 ? blend(fg, bg) : fg;
      const ratio = contrast(solidFg, bg);
      const tag = el.tagName.toLowerCase();
      const minRatio = (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'p' || tag === 'td' || tag === 'th') ? 4.2 : 3.0;
      if (ratio < minRatio) {
        out.push({
          tag,
          text: directText.slice(0, 48),
          fg: cs.color,
          bg: 'rgb(' + bg.slice(0, 3).map((n) => Math.round(n)).join(',') + ')',
          ratio: Number(ratio.toFixed(2)),
        });
      }
    }
    return out.slice(0, 10);
  })()`);

  assert.equal(
    violations.length,
    0,
    `${label}: contrast violation(s): ${JSON.stringify(violations)}`
  );
}

export interface ResponsiveAuditResult {
  scrollWidth: number;
  innerWidth: number;
  navOverflow: boolean;
  clippedHeadings: string[];
  overflowingSvgs: number;
  overlappingNavButtons: string[];
  hasTableOverflowWrapper: boolean;
  tableScrollContained: boolean;
}

export async function auditResponsiveLayout(
  page: BrowserPageHandle,
  width: number,
  height: number,
  label: string,
  options: { checkTableScroll?: boolean } = {}
): Promise<ResponsiveAuditResult> {
  await page.setViewport(width, height);
  await new Promise((r) => setTimeout(r, 250));

  const res = await page.evaluate<ResponsiveAuditResult>(`(() => {
    const innerWidth = window.innerWidth;
    const scrollWidth = document.documentElement.scrollWidth;

    const nav = document.querySelector('header, nav');
    let navOverflow = false;
    const overlappingNavButtons = [];
    if (nav) {
      const navRect = nav.getBoundingClientRect();
      if (nav.scrollWidth > innerWidth + 2 || navRect.right > innerWidth + 2) {
        navOverflow = true;
      }
      const navItems = Array.from(nav.querySelectorAll('button, a')).filter((el) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 1 && r.height > 1;
      });
      for (let i = 0; i < navItems.length; i++) {
        const a = navItems[i].getBoundingClientRect();
        if (a.right > innerWidth + 2) {
          navOverflow = true;
        }
        for (let j = i + 1; j < navItems.length; j++) {
          const b = navItems[j].getBoundingClientRect();
          const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
          const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
          if (ix * iy > 6) {
            overlappingNavButtons.push((navItems[i].textContent || '').trim() + ' <-> ' + (navItems[j].textContent || '').trim());
          }
        }
      }
    }

    const clippedHeadings = [];
    for (const h of Array.from(document.querySelectorAll('h1, h2, h3'))) {
      if (h.closest('.overflow-x-auto')) continue;
      const cs = getComputedStyle(h);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = h.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > innerWidth + 2 || (cs.textOverflow !== 'ellipsis' && cs.overflowX === 'hidden' && h.scrollWidth > h.clientWidth + 2)) {
        clippedHeadings.push((h.textContent || '').trim().slice(0, 40));
      }
    }

    let overflowingSvgs = 0;
    for (const svg of Array.from(document.querySelectorAll('svg'))) {
      if (svg.closest('.overflow-x-auto, .overflow-hidden, [aria-hidden="true"]')) continue;
      const r = svg.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > innerWidth + 4 || r.left < -4) {
        overflowingSvgs++;
      }
    }

    const wrappers = Array.from(document.querySelectorAll('.overflow-x-auto')).filter((w) => w.querySelector('table'));
    const hasTableOverflowWrapper = wrappers.length > 0;
    const tableScrollContained = !hasTableOverflowWrapper || scrollWidth <= innerWidth + 1;

    return {
      scrollWidth,
      innerWidth,
      navOverflow,
      clippedHeadings,
      overflowingSvgs,
      overlappingNavButtons,
      hasTableOverflowWrapper,
      tableScrollContained,
    };
  })()`);

  assert.ok(
    res.scrollWidth <= res.innerWidth + 1,
    `${label} (${width}x${height}): horizontal page overflow scrollWidth=${res.scrollWidth} > innerWidth=${res.innerWidth}`
  );
  assert.equal(res.navOverflow, false, `${label} (${width}x${height}): navbar overflows viewport`);
  assert.deepEqual(
    res.overlappingNavButtons,
    [],
    `${label} (${width}x${height}): overlapping navbar controls`
  );
  assert.deepEqual(
    res.clippedHeadings,
    [],
    `${label} (${width}x${height}): clipped headings: ${res.clippedHeadings.join(', ')}`
  );
  assert.equal(
    res.overflowingSvgs,
    0,
    `${label} (${width}x${height}): ${res.overflowingSvgs} SVG(s) extend outside viewport`
  );
  if (options.checkTableScroll) {
    assert.equal(res.hasTableOverflowWrapper, true, `${label}: missing .overflow-x-auto table wrapper`);
    assert.equal(res.tableScrollContained, true, `${label}: table overflow escaped page viewport`);
  }
  return res;
}

export async function collectSvgPaletteSnapshot(
  page: BrowserPageHandle,
  containerSelector: string
): Promise<{ strokes: string[]; fills: string[] }> {
  return page.evaluate<{ strokes: string[]; fills: string[] }>(`(() => {
    const root = document.querySelector(${JSON.stringify(containerSelector)});
    if (!root) return { strokes: [], fills: [] };
    const strokes = new Set();
    const fills = new Set();
    const nodes = root.matches('svg') ? [root, ...root.querySelectorAll('*')] : Array.from(root.querySelectorAll('svg, svg *'));
    for (const el of nodes) {
      const cs = getComputedStyle(el);
      if (cs.stroke && cs.stroke !== 'none' && cs.stroke !== 'transparent') strokes.add(cs.stroke);
      if (cs.fill && cs.fill !== 'none' && cs.fill !== 'transparent') fills.add(cs.fill);
    }
    return { strokes: Array.from(strokes).sort(), fills: Array.from(fills).sort() };
  })()`);
}
