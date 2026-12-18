import assert from 'node:assert/strict';
import {
  BANNED_GOVERNANCE_TEXTS,
  BANNED_SYNTHETIC_SENTIMENT_PATTERNS,
  INVALID_QUERIES,
} from '../fixtures/equities';
import { assertNoBannedPlaceholders, assertNonEmptyString } from '../helpers/assertions';
import {
  assertLandingCleanDom,
  openCommandPaletteViaShortcut,
  openComparisonModalViaPalette,
  submitQueryAndWaitForDossier,
  typeInSearchAndWaitForDropdown,
} from '../helpers/ui_actions';
import type { E2ETestCase } from '../types';

export const tier4Tests: E2ETestCase[] = [
  {
    id: 'T4-01',
    tier: 4,
    feature: 'F9',
    requirement: 'R1',
    channel: 'browser',
    description: 'Small-Cap Equity Discovery & Full Dossier Audit (CUPID) on http://localhost:3001',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.grantClipboardPermissions();
        await page.navigate(ctx.config.baseUrl, 1200);
        await assertLandingCleanDom(page);

        await typeInSearchAndWaitForDropdown(page, 'CUPID', 'cupid', ctx.config.timeoutMs);
        await page.clickByText('CUPID', 'button');
        const analyze = await page.waitForNetworkResponse('/api/analyze', ctx.config.timeoutMs, 'POST');
        assert.equal(analyze.status, 200);

        await page.waitForSelector('#section-snapshot', ctx.config.timeoutMs);
        await page.waitForSelector('#section-sentiment', ctx.config.timeoutMs);

        // Refresh Live Quote
        await page.clickByText('Live Quote', 'button');
        const quote = await page.waitForNetworkResponse('/api/quote', 20_000, 'GET');
        assert.equal(quote.status, 200);

        // Scroll through all 6 sections
        for (const sec of ['snapshot', 'financials', 'business', 'governance', 'research', 'sentiment']) {
          await page.evaluate(`document.querySelector('#section-${sec}')?.scrollIntoView()`);
          await new Promise((r) => setTimeout(r, 150));
        }

        const body = await page.getBodyText();
        assertNoBannedPlaceholders(body, 'T4-01 CUPID full dossier');
        const lower = body.toLowerCase();
        for (const banned of BANNED_GOVERNANCE_TEXTS) {
          assert.ok(!lower.includes(banned), `T4-01 dossier contains hardcoded '${banned}'`);
        }

        await page.click('button[title="Copy Markdown Report"]');
        await page.bringToFront?.();
        const clip = await page.evaluate<string>('navigator.clipboard.readText()');
        assertNonEmptyString(clip, 'T4-01 Clipboard Markdown');
        assertNoBannedPlaceholders(clip, 'T4-01 Markdown');

        assert.deepEqual(page.getConsoleErrors(), [], 'T4-01 console errors');
        assert.deepEqual(page.getPageErrors(), [], 'T4-01 page errors');
        const fiveXx = page.getNetworkResponses().filter((r) => (r.status ?? 0) >= 500);
        assert.equal(fiveXx.length, 0, 'T4-01 observed HTTP 5xx');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T4-02',
    tier: 4,
    feature: 'F9',
    requirement: 'R2',
    channel: 'browser',
    description: 'Company-Name Search & Business/Copilot Deep Dive (Balu Forge -> BALUFORGE)',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await typeInSearchAndWaitForDropdown(page, 'Balu Forge', 'BALUFORGE', ctx.config.timeoutMs);
        await page.clickByText('BALUFORGE', 'button');

        const analyze = await page.waitForNetworkResponse('/api/analyze', ctx.config.timeoutMs, 'POST');
        assert.equal(analyze.status, 200);
        await page.waitForSelector('#section-research', ctx.config.timeoutMs);

        await page.fill(
          '#section-research input[type="text"]',
          "Summarize Balu Forge's manufacturing capacity and debt profile"
        );
        await page.click('#section-research button[type="submit"]');
        const ask = await page.waitForNetworkResponse('/api/ask', 45_000, 'POST');
        assert.equal(ask.status, 200);

        // Open Watchlist Drawer cleanly
        await page.click('#nav-watchlist-btn');
        await page.waitFor(`document.body.innerText.includes('Your Stock Watchlist')`, 5_000, 150);

        assert.deepEqual(page.getConsoleErrors(), [], 'T4-02 console errors');
        assert.deepEqual(page.getPageErrors(), [], 'T4-02 page errors');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T4-03',
    tier: 4,
    feature: 'F9',
    requirement: 'R4',
    channel: 'browser',
    description: 'Thinly Traded BSE-Only Numeric Scrip Micro-Cap (512361 / 500014) Partial-Data N/A Journey',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await typeInSearchAndWaitForDropdown(page, '512361', '512361', ctx.config.timeoutMs);
        await page.clickByText('512361', 'button');

        const analyze = await page.waitForNetworkResponse('/api/analyze', ctx.config.timeoutMs, 'POST');
        assert.equal(analyze.status, 200);
        await page.waitForSelector('#section-sentiment', ctx.config.timeoutMs);

        const body = await page.getBodyText();
        assertNoBannedPlaceholders(body, 'T4-03 BSE 512361 dossier');
        const lower = body.toLowerCase();
        for (const pat of BANNED_SYNTHETIC_SENTIMENT_PATTERNS) {
          assert.ok(!lower.includes(pat), `T4-03 Sentiment contains fabricated boilerplate '${pat}'`);
        }
        assert.deepEqual(page.getPageErrors(), [], 'T4-03 page errors');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T4-04',
    tier: 4,
    feature: 'F9',
    requirement: 'R2',
    channel: 'browser',
    description: 'Command Palette Power-User Workflow (ANDHRAPET) & Tab Jump + PDF Export',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await openCommandPaletteViaShortcut(page);
        await page.fill('input[placeholder*="Search NSE/BSE"]', 'ANDHRAPET');
        await page.waitForNetworkResponse('/api/stocks/search', 15_000, 'GET');
        await page.waitFor(`document.body.innerText.toUpperCase().includes('ANDHRAPET')`, 15_000, 150);
        await page.clickByText('ANDHRAPET', 'button');

        const analyze = await page.waitForNetworkResponse('/api/analyze', ctx.config.timeoutMs, 'POST');
        assert.equal(analyze.status, 200);
        await page.waitForSelector('#section-governance', ctx.config.timeoutMs);

        await openCommandPaletteViaShortcut(page);
        await page.clickByText('Jump to Governance', 'button');
        await new Promise((r) => setTimeout(r, 300));

        await page.click('button[title="Export PDF Report"]');
        assert.deepEqual(page.getPageErrors(), [], 'T4-04 page errors');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T4-05',
    tier: 4,
    feature: 'F9',
    requirement: 'R3',
    channel: 'browser',
    description: 'Multi-Stock Peer Comparison & Mid-Session Switching (CUPID vs ANDHRAPET -> BALUFORGE)',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await openComparisonModalViaPalette(page);
        await page.evaluate(`(() => {
          const heading = Array.from(document.querySelectorAll('h3')).find(h => (h.textContent || '').includes('Peer Comparison'));
          const modal = heading ? heading.closest('div.fixed') : null;
          const inputs = modal ? Array.from(modal.querySelectorAll('input')) : [];
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
          if (inputs[0]) { setter?.call(inputs[0], 'CUPID'); inputs[0].dispatchEvent(new Event('input', { bubbles: true })); }
          if (inputs[1]) { setter?.call(inputs[1], 'ANDHRAPET'); inputs[1].dispatchEvent(new Event('input', { bubbles: true })); }
        })()`);
        await page.clickByText('Compare', 'button');
        await page.waitForSelector('#section-snapshot', ctx.config.timeoutMs);

        // Switch mid-session to BALUFORGE
        await submitQueryAndWaitForDossier(page, 'BALUFORGE', ctx.config.timeoutMs);
        const h1 = await page.evaluate<string>('document.querySelector("h1")?.innerText || ""');
        assert.match(h1, /balu/i);
        assert.deepEqual(page.getPageErrors(), [], 'T4-05 page errors');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T4-06',
    tier: 4,
    feature: 'F9',
    requirement: 'R1',
    channel: 'browser',
    description: 'Full-Stack Error Resilience & Recovery Journey (ZZZINVALIDMICRO999 -> CUPID)',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await page.fill('#company-search-input', INVALID_QUERIES[2]);
        await page.click('#company-search-submit-btn');
        await page.waitFor(`document.body.innerText.includes('Lookup Error:')`, 30_000, 200);

        await submitQueryAndWaitForDossier(page, 'CUPID', ctx.config.timeoutMs);
        assert.deepEqual(page.getConsoleErrors(), [], 'T4-06 console errors');
        assert.deepEqual(page.getPageErrors(), [], 'T4-06 page errors');
      } finally {
        await page.close();
      }
    },
  },
];
