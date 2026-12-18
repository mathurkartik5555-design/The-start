import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BANNED_GOVERNANCE_TEXTS } from '../fixtures/equities';
import { assertNoBannedPlaceholders } from '../helpers/assertions';
import {
  assertLandingCleanDom,
  openCommandPaletteViaShortcut,
  openComparisonModalViaPalette,
  submitQueryAndWaitForDossier,
} from '../helpers/ui_actions';
import {
  auditContrast,
  auditResponsiveLayout,
  assertZeroRuntimeErrors,
  collectSvgPaletteSnapshot,
  getThemeState,
  resolveScreenshotPath,
  setThemeViaToggle,
} from '../helpers/visual_audit';
import type { E2ETestCase } from '../types';

function readFileIfExists(relPath: string): string | null {
  const full = path.resolve(process.cwd(), relPath);
  return fs.existsSync(full) ? fs.readFileSync(full, 'utf-8') : null;
}

function collectFilesRecursive(dirRel: string, extFilter: string[]): string[] {
  const root = path.resolve(process.cwd(), dirRel);
  if (!fs.existsSync(root)) return [];
  const results: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (extFilter.some((ext) => entry.name.endsWith(ext))) {
        results.push(full);
      }
    }
  };
  walk(root);
  return results;
}

export const tier5VisualRedesignTests: E2ETestCase[] = [
  {
    id: 'T4-07',
    tier: 4,
    feature: 'F1',
    requirement: 'R1',
    channel: 'browser',
    description: 'Discovery Shell Dual-Theme Toggle, Persistence, Macro/Ticker Controls & Responsive Screenshots',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.setViewport(1440, 900);
        await page.navigate(ctx.config.baseUrl, 1000);
        await assertLandingCleanDom(page);

        assert.equal(await page.exists('#theme-toggle-btn'), true, 'Navbar must expose #theme-toggle-btn');

        // Verify live macro strip renders macro metrics without error
        await page.waitFor(
          `/gdp|cpi|inflation|macro/i.test(document.body.innerText || '')`,
          10_000,
          150
        );

        // Verify LiveMarketTicker pause/resume control if rendered
        const hasPauseBtn = await page.exists('button[aria-pressed]');
        if (hasPauseBtn) {
          const beforePressed = await page.evaluate<string>(
            'document.querySelector("button[aria-pressed]")?.getAttribute("aria-pressed") || ""'
          );
          await page.click('button[aria-pressed]');
          const afterPressed = await page.evaluate<string>(
            'document.querySelector("button[aria-pressed]")?.getAttribute("aria-pressed") || ""'
          );
          assert.notEqual(afterPressed, beforePressed, 'LiveMarketTicker Pause/Resume must toggle aria-pressed');
          await page.click('button[aria-pressed]');
        }

        // Light theme desktop check
        const lightSnap = await setThemeViaToggle(page, 'light');
        const lightSvg = await collectSvgPaletteSnapshot(page, 'main');
        await auditContrast(page, 'T4-07 landing desktop light');
        await auditResponsiveLayout(page, 1440, 900, 'T4-07 landing desktop light');
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'landing-desktop-light.png'));

        // Dark theme desktop check
        const darkSnap = await setThemeViaToggle(page, 'dark');
        const darkSvg = await collectSvgPaletteSnapshot(page, 'main');
        assert.notEqual(darkSnap.bodyBg, lightSnap.bodyBg, 'Body backgroundColor must change across themes');
        assert.notEqual(darkSnap.bodyColor, lightSnap.bodyColor, 'Body color must change across themes');
        if (lightSvg.strokes.length > 0 || darkSvg.strokes.length > 0) {
          assert.notDeepEqual(darkSvg, lightSvg, 'Landing SVG palette should adapt across themes');
        }
        await auditContrast(page, 'T4-07 landing desktop dark');
        await auditResponsiveLayout(page, 1440, 900, 'T4-07 landing desktop dark');
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'landing-desktop-dark.png'));

        // Reload persistence check (no FOUC / theme preserved)
        await page.navigate(ctx.config.baseUrl, 800);
        const persisted = await getThemeState(page);
        assert.equal(persisted.theme, 'dark', 'Theme preference must persist across reload');

        // Mobile dark & light checks
        await auditResponsiveLayout(page, 390, 844, 'T4-07 landing mobile dark');
        await auditContrast(page, 'T4-07 landing mobile dark');
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'landing-mobile-dark.png'));

        await setThemeViaToggle(page, 'light');
        await auditResponsiveLayout(page, 390, 844, 'T4-07 landing mobile light');
        await auditContrast(page, 'T4-07 landing mobile light');
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'landing-mobile-light.png'));

        assertZeroRuntimeErrors(page, 'T4-07');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T4-08',
    tier: 4,
    feature: 'F6',
    requirement: 'R1',
    channel: 'browser',
    description: 'Loading Skeleton & Active Dossier Hero/Tabs Dual-Theme Contrast & SVG Adaptation (CUPID)',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.setViewport(1440, 900);
        await page.navigate(ctx.config.baseUrl, 900);
        await setThemeViaToggle(page, 'dark');

        await page.clearNetworkAndLogs();
        await page.fill('#company-search-input', 'CUPID');
        await page.click('#company-search-submit-btn');

        // Capture loading skeleton state before dossier mounts
        await new Promise((r) => setTimeout(r, 250));
        const isStillLoading = !(await page.exists('#section-snapshot'));
        if (isStillLoading) {
          const loadingText = (await page.getBodyText()).toLowerCase();
          assert.ok(!loadingText.includes('overclock'), 'Loading skeleton must not show legacy Overclock gimmick');
          await page.captureScreenshot(resolveScreenshotPath(ctx, 'loading-skeleton-dark.png'));
        }

        const analyze = await page.waitForNetworkResponse('/api/analyze', Math.max(ctx.config.timeoutMs, 90_000), 'POST');
        assert.equal(analyze.status, 200);
        await page.waitForSelector('#section-snapshot', ctx.config.timeoutMs);
        await page.waitForSelector('#section-sentiment', ctx.config.timeoutMs);

        // Wait for sentiment section to finish fetching if still loading
        await page.evaluate('document.querySelector("#section-sentiment")?.scrollIntoView()');
        await page.waitFor(
          `/composite sentiment index/i.test(document.querySelector('#section-sentiment')?.innerText || '')`,
          30_000,
          250
        );

        // Dark mode audit on Snapshot & Sentiment
        await page.evaluate('window.scrollTo(0, 0)');
        await new Promise((r) => setTimeout(r, 250));
        const darkSparkline = await collectSvgPaletteSnapshot(page, 'main');
        await auditContrast(page, 'T4-08 dossier dark', 'main');
        await auditResponsiveLayout(page, 1440, 900, 'T4-08 dossier desktop dark');
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'dossier-snapshot-desktop-dark.png'));

        await page.evaluate('document.querySelector("#section-sentiment")?.scrollIntoView()');
        await new Promise((r) => setTimeout(r, 300));
        const darkGauge = await collectSvgPaletteSnapshot(page, '#section-sentiment');
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'dossier-sentiment-desktop-dark.png'));

        // Toggle to Light mode and verify SVG & surface adaptation
        await page.evaluate('window.scrollTo(0, 0)');
        await setThemeViaToggle(page, 'light');
        await new Promise((r) => setTimeout(r, 250));
        const lightSparkline = await collectSvgPaletteSnapshot(page, 'main');
        assert.notDeepEqual(lightSparkline, darkSparkline, 'Workspace SVG strokes/fills must adapt between Dark and Light');
        await auditContrast(page, 'T4-08 dossier light', 'main');
        await auditResponsiveLayout(page, 1440, 900, 'T4-08 dossier desktop light');
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'dossier-snapshot-desktop-light.png'));

        await page.evaluate('document.querySelector("#section-sentiment")?.scrollIntoView()');
        await new Promise((r) => setTimeout(r, 300));
        const lightGauge = await collectSvgPaletteSnapshot(page, '#section-sentiment');
        if (darkGauge.strokes.length > 0 || lightGauge.strokes.length > 0) {
          assert.notDeepEqual(lightGauge, darkGauge, 'Sentiment gauge SVG palette must adapt across themes');
        }
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'dossier-sentiment-desktop-light.png'));

        const bodyLower = (await page.getBodyText()).toLowerCase();
        for (const banned of BANNED_GOVERNANCE_TEXTS) {
          assert.ok(!bodyLower.includes(banned), `Dossier contains banned governance text '${banned}'`);
        }

        assertZeroRuntimeErrors(page, 'T4-08');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T4-09',
    tier: 4,
    feature: 'F6',
    requirement: 'R3',
    channel: 'browser',
    description: 'Charts, DetailedFinancialTable Analyst Controls & Mobile Overflow Isolation (CUPID)',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.setViewport(1440, 900);
        await page.navigate(ctx.config.baseUrl, 900);
        await submitQueryAndWaitForDossier(page, 'CUPID', Math.max(ctx.config.timeoutMs, 90_000));

        await page.evaluate('document.querySelector("#section-financials")?.scrollIntoView()');
        await new Promise((r) => setTimeout(r, 300));

        // Verify trajectory chart metric toggles if present
        for (const label of ['PAT', 'Margin', 'Revenue']) {
          const exists = await page.evaluate<boolean>(
            `Array.from(document.querySelectorAll('#section-financials button')).some(b => (b.textContent || '').trim().toLowerCase().includes(${JSON.stringify(label.toLowerCase())}))`
          );
          if (exists) {
            await page.evaluate(`(() => {
              const btn = Array.from(document.querySelectorAll('#section-financials button')).find(b => (b.textContent || '').trim().toLowerCase().includes(${JSON.stringify(label.toLowerCase())}));
              btn?.click();
            })()`);
          }
        }

        // Verify DetailedFinancialTable controls: ₹ Cr -> ₹ Lakh unit toggle & EPS exemption
        const tableCheck = await page.evaluate<{ hasTable: boolean; epsBefore: string; revBefore: string }>(`(() => {
          const sec = document.querySelector('#section-financials');
          const tbl = sec?.querySelector('table');
          if (!tbl) return { hasTable: false, epsBefore: '', revBefore: '' };
          const rows = Array.from(tbl.querySelectorAll('tbody tr'));
          const epsRow = rows.find(r => /eps/i.test(r.textContent || ''));
          const revRow = rows.find(r => /revenue|sales/i.test(r.textContent || ''));
          return {
            hasTable: true,
            epsBefore: epsRow ? (epsRow.querySelectorAll('td')[1]?.textContent || '').trim() : '',
            revBefore: revRow ? (revRow.querySelectorAll('td')[1]?.textContent || '').trim() : '',
          };
        })()`);
        assert.equal(tableCheck.hasTable, true, '#section-financials must mount DetailedFinancialTable');

        const hasLakhBtn = await page.evaluate<boolean>(
          `Array.from(document.querySelectorAll('#section-financials button')).some(b => /lakh/i.test(b.textContent || ''))`
        );
        if (hasLakhBtn) {
          await page.evaluate(`(() => {
            const btn = Array.from(document.querySelectorAll('#section-financials button')).find(b => /lakh/i.test(b.textContent || ''));
            btn?.click();
          })()`);
          await new Promise((r) => setTimeout(r, 150));
          const epsAfter = await page.evaluate<string>(`(() => {
            const tbl = document.querySelector('#section-financials table');
            const rows = Array.from(tbl?.querySelectorAll('tbody tr') || []);
            const epsRow = rows.find(r => /eps/i.test(r.textContent || ''));
            return epsRow ? (epsRow.querySelectorAll('td')[1]?.textContent || '').trim() : '';
          })()`);
          if (tableCheck.epsBefore && epsAfter) {
            assert.equal(epsAfter, tableCheck.epsBefore, 'EPS row must remain unscaled when toggling ₹ Cr -> ₹ Lakh');
          }
          // Restore ₹ Cr
          await page.evaluate(`(() => {
            const btn = Array.from(document.querySelectorAll('#section-financials button')).find(b => /cr\\b/i.test(b.textContent || ''));
            btn?.click();
          })()`);
        }

        const finText = await page.evaluate<string>('document.querySelector("#section-financials")?.innerText || ""');
        assert.ok(!/\bNaN\b/.test(finText), '#section-financials must never display NaN');
        assertNoBannedPlaceholders(finText, 'T4-09 #section-financials');

        // Light & Dark desktop screenshots + contrast
        await setThemeViaToggle(page, 'light');
        await page.evaluate('document.querySelector("#section-financials")?.scrollIntoView()');
        await new Promise((r) => setTimeout(r, 250));
        await auditContrast(page, 'T4-09 financials light', '#section-financials');
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'financials-charts-desktop-light.png'));

        await setThemeViaToggle(page, 'dark');
        await page.evaluate('document.querySelector("#section-financials")?.scrollIntoView()');
        await new Promise((r) => setTimeout(r, 250));
        await auditContrast(page, 'T4-09 financials dark', '#section-financials');
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'financials-charts-desktop-dark.png'));

        // Mobile 390x844 table scroll isolation & header clipping audit in both themes
        await auditResponsiveLayout(page, 390, 844, 'T4-09 financials mobile dark', { checkTableScroll: true });
        await page.evaluate('document.querySelector("#section-financials table")?.scrollIntoView()');
        await new Promise((r) => setTimeout(r, 200));
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'financials-mobile-dark.png'));

        await setThemeViaToggle(page, 'light');
        await auditResponsiveLayout(page, 390, 844, 'T4-09 financials mobile light', { checkTableScroll: true });
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'financials-mobile-light.png'));

        assertZeroRuntimeErrors(page, 'T4-09');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T4-10',
    tier: 4,
    feature: 'F8',
    requirement: 'R2',
    channel: 'browser',
    description: 'Modals & Drawers Dual-Theme Contrast & Keyboard Accessibility Audit',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.setViewport(1440, 900);
        await page.navigate(ctx.config.baseUrl, 900);
        await submitQueryAndWaitForDossier(page, 'CUPID', Math.max(ctx.config.timeoutMs, 90_000));

        // 1. CommandPalette (Dark)
        await setThemeViaToggle(page, 'dark');
        await openCommandPaletteViaShortcut(page);
        await auditContrast(page, 'T4-10 CommandPalette dark', 'div.fixed');
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'command-palette-dark.png'));
        await page.pressKey('Escape');
        await new Promise((r) => setTimeout(r, 150));

        // 2. ComparisonModal (Light)
        await setThemeViaToggle(page, 'light');
        await openComparisonModalViaPalette(page);
        await auditContrast(page, 'T4-10 ComparisonModal light', 'div.fixed');
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'comparison-modal-light.png'));
        await page.pressKey('Escape');
        await new Promise((r) => setTimeout(r, 200));

        // 3. WatchlistDrawer (Dark)
        await setThemeViaToggle(page, 'dark');
        await page.click('#nav-watchlist-btn');
        await page.waitFor(`document.body.innerText.includes('Your Stock Watchlist')`, 5_000, 150);
        await auditContrast(page, 'T4-10 WatchlistDrawer dark', 'div.fixed');
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'watchlist-drawer-dark.png'));
        await page.pressKey('Escape');
        await new Promise((r) => setTimeout(r, 200));

        // 4. FloatingCopilotDrawer via Ctrl+J (Light)
        await setThemeViaToggle(page, 'light');
        await page.evaluate('document.body?.focus?.()');
        await page.pressKey('j', 2);
        await new Promise((r) => setTimeout(r, 250));
        const hasCopilotDrawer = await page.evaluate<boolean>(
          `Array.from(document.querySelectorAll('div.fixed')).some(d => /copilot|ask/i.test(d.textContent || ''))`
        );
        if (hasCopilotDrawer) {
          await auditContrast(page, 'T4-10 FloatingCopilotDrawer light', 'div.fixed');
          await page.captureScreenshot(resolveScreenshotPath(ctx, 'copilot-drawer-light.png'));
          await page.pressKey('Escape');
          await new Promise((r) => setTimeout(r, 200));
        }

        // 5. GroundingSourcesModal (Sources button)
        const hasSourcesBtn = await page.evaluate<boolean>(
          `Array.from(document.querySelectorAll('button')).some(b => /^sources\\b/i.test((b.textContent || '').trim()))`
        );
        if (hasSourcesBtn) {
          await page.clickByText('Sources', 'button');
          await new Promise((r) => setTimeout(r, 200));
          await auditContrast(page, 'T4-10 GroundingSourcesModal light', 'div.fixed');
          await page.pressKey('Escape');
          await new Promise((r) => setTimeout(r, 150));
        }

        assertZeroRuntimeErrors(page, 'T4-10');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T4-11',
    tier: 4,
    feature: 'F9',
    requirement: 'R4',
    channel: 'browser',
    description: 'Micro-Cap Partial-Data (512361) Honest Empty-State & Dual-Theme Audit (Zero ITC Fallback)',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.setViewport(1440, 900);
        await page.navigate(ctx.config.baseUrl, 900);
        await submitQueryAndWaitForDossier(page, '512361', Math.max(ctx.config.timeoutMs, 90_000));

        const bodyText = await page.getBodyText();
        assertNoBannedPlaceholders(bodyText, 'T4-11 microcap 512361');
        assert.ok(!bodyText.includes('ITC Limited'), 'Micro-cap dossier must never leak ITC Limited fallback data');
        assert.ok(!/\bNaN\b/.test(bodyText), 'Micro-cap dossier must never render NaN');

        await setThemeViaToggle(page, 'light');
        await auditContrast(page, 'T4-11 microcap light', 'main');
        await auditResponsiveLayout(page, 1440, 900, 'T4-11 microcap desktop light');
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'microcap-dossier-light.png'));

        await setThemeViaToggle(page, 'dark');
        await auditContrast(page, 'T4-11 microcap dark', 'main');
        await auditResponsiveLayout(page, 1440, 900, 'T4-11 microcap desktop dark');
        await page.captureScreenshot(resolveScreenshotPath(ctx, 'microcap-dossier-dark.png'));

        assertZeroRuntimeErrors(page, 'T4-11');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T4-12',
    tier: 4,
    feature: 'F1',
    requirement: 'R1',
    channel: 'static',
    description: 'Static Source Hygiene: Deleted Slop Files, Theme Provider, and Zero Hardcoded Chart/Table Fallbacks',
    requiresBrowser: false,
    async run() {
      const deletedFiles = [
        'components/ui/liquid-metal.tsx',
        'components/ui/generate-button.tsx',
        'components/ui/flip-text.tsx',
        'components/ui/gooey-text-reveal.tsx',
        'components/Section1Overview.tsx',
        'components/Section2Financials.tsx',
        'components/Section3Management.tsx',
        'components/Section4Strengths.tsx',
        'components/Section5Weaknesses.tsx',
        'components/Section6Rivalry.tsx',
        'components/Section7Macro.tsx',
        'components/Section8Touchpoints.tsx',
      ];
      for (const rel of deletedFiles) {
        assert.equal(
          fs.existsSync(path.resolve(process.cwd(), rel)),
          false,
          `Legacy slop/unused file '${rel}' must be deleted`
        );
      }

      assert.ok(readFileIfExists('lib/theme.tsx'), 'lib/theme.tsx must exist');
      assert.ok(readFileIfExists('components/ThemeToggle.tsx'), 'components/ThemeToggle.tsx must exist');

      const uiFiles = [
        ...collectFilesRecursive('components', ['.ts', '.tsx']),
        ...collectFilesRecursive('app', ['.ts', '.tsx']),
      ];
      const bannedImports = ['@paper-design/shaders-react', 'thinking-orbs', 'ThinkingOrb', 'LiquidMetalBackground'];
      for (const file of uiFiles) {
        const src = fs.readFileSync(file, 'utf-8');
        for (const banned of bannedImports) {
          assert.ok(
            !src.includes(banned),
            `${path.relative(process.cwd(), file)} still references banned slop '${banned}'`
          );
        }
      }

      for (const chartRel of [
        'components/charts/InteractiveTrajectoryChart.tsx',
        'components/charts/FinancialWaterfallBridge.tsx',
        'components/DetailedFinancialTable.tsx',
      ]) {
        const src = readFileIfExists(chartRel);
        assert.ok(src, `Missing ${chartRel}`);
        assert.ok(!src.includes('DEFAULT_SERIES'), `${chartRel} still contains hardcoded DEFAULT_SERIES fallback`);
        assert.ok(!src.includes('ITC Limited'), `${chartRel} still references ITC Limited fallback`);
      }
    },
  },
];
