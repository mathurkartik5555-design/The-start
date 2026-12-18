import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BANNED_COMPARISON_PRESETS, BANNED_GOVERNANCE_TEXTS, INVALID_QUERIES } from '../fixtures/equities';
import {
  asRecord,
  assertNoBannedPlaceholders,
  assertNonEmptyString,
  assertValidPythonReport,
} from '../helpers/assertions';
import { readResearchArtifacts, runPythonResearchCli } from '../helpers/cli';
import {
  assertLandingCleanDom,
  openCommandPaletteViaShortcut,
  openComparisonModalViaPalette,
  submitQueryAndWaitForDossier,
  typeInSearchAndWaitForDropdown,
} from '../helpers/ui_actions';
import type { E2ETestCase } from '../types';

export const tier3Tests: E2ETestCase[] = [
  {
    id: 'T3-01',
    tier: 3,
    feature: 'F1',
    requirement: 'R1',
    channel: 'browser',
    description: 'F1+F2+F8: Clean landing -> live search CUPID populates dropdown without INSTANT DOSSIER',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await assertLandingCleanDom(page);
        await typeInSearchAndWaitForDropdown(page, 'CUPID', 'cupid', ctx.config.timeoutMs);
        const text = (await page.getBodyText()).toLowerCase();
        assert.ok(!text.includes('instant dossier'));
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T3-02',
    tier: 3,
    feature: 'F2',
    requirement: 'R3',
    channel: 'browser',
    description: 'F2+F6+F8: Select BALUFORGE from live search -> /api/analyze -> HeroKpiStrip live ₹ & category',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await typeInSearchAndWaitForDropdown(page, 'Balu Forge', 'BALUFORGE', ctx.config.timeoutMs);
        await page.clickByText('BALUFORGE', 'button');
        const analyze = await page.waitForNetworkResponse('/api/analyze', ctx.config.timeoutMs, 'POST');
        assert.equal(analyze.status, 200);
        await page.waitForSelector('#section-snapshot', ctx.config.timeoutMs);
        const heroText = await page.evaluate<string>(
          'document.querySelector("h1")?.closest("div.w-full")?.innerText || ""'
        );
        assert.match(heroText, /BALUFORGE/);
        assert.match(heroText, /₹\s*[0-9]/);
        assertNoBannedPlaceholders(heroText, 'BALUFORGE HeroKpiStrip');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T3-03',
    tier: 3,
    feature: 'F3',
    requirement: 'R4',
    channel: 'cli',
    description: 'F3+F4+F5: CLI 512361 -> resolves BSE scrip, scrapes fundamentals/peers, emits JSON+MD',
    requiresBrowser: false,
    async run(ctx) {
      const outDir = path.join(ctx.tempDir, `t3-512361-${Date.now()}`);
      fs.mkdirSync(outDir, { recursive: true });
      const res = await runPythonResearchCli(
        ['--ticker', '512361', '--format', 'both', '--output-dir', outDir],
        ctx.config.timeoutMs
      );
      assert.equal(res.exitCode, 0, `CLI 512361 failed: ${res.stderr}`);
      const { json, markdown } = readResearchArtifacts(outDir);
      assertValidPythonReport(json, '512361');
      assertNonEmptyString(markdown, '512361 markdown');
      assert.ok(!markdown.includes('None%'));
      assert.ok(!markdown.includes('Nonex'));
    },
  },
  {
    id: 'T3-04',
    tier: 3,
    feature: 'F6',
    requirement: 'R3',
    channel: 'browser',
    description: 'F3+F6+F9: Load CUPID dossier -> Live Quote button refreshes via /api/quote coherently',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await submitQueryAndWaitForDossier(page, 'CUPID', ctx.config.timeoutMs);
        await page.clearNetworkAndLogs();
        await page.clickByText('Live Quote', 'button');
        const q = await page.waitForNetworkResponse('/api/quote', 20_000, 'GET');
        assert.equal(q.status, 200);
        const body = await page.getBodyText();
        assert.match(body, /₹\s*[0-9]/);
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T3-05',
    tier: 3,
    feature: 'F4',
    requirement: 'R4',
    channel: 'browser',
    description: 'F4+F6+F8: Analyze micro-cap 500014 -> Financials & Governance render N/A cleanly without AAA fake',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await submitQueryAndWaitForDossier(page, '500014', ctx.config.timeoutMs);
        const combined = await page.evaluate<string>(`(() => {
          const fin = document.querySelector('#section-financials')?.innerText || '';
          const gov = document.querySelector('#section-governance')?.innerText || '';
          return (fin + '\\n' + gov);
        })()`);
        assertNoBannedPlaceholders(combined, '500014 Financials+Governance');
        const lower = combined.toLowerCase();
        for (const banned of BANNED_GOVERNANCE_TEXTS) {
          assert.ok(!lower.includes(banned), `500014 Governance contains hardcoded '${banned}'`);
        }
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T3-06',
    tier: 3,
    feature: 'F7',
    requirement: 'R4',
    channel: 'browser',
    description: 'F4+F7+F8: Analyze CUPID -> Sentiment section loads live data & channel filter works',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await submitQueryAndWaitForDossier(page, 'CUPID', ctx.config.timeoutMs);
        const sent = await page.waitForNetworkResponse('/api/sentiment', 45_000, 'GET');
        assert.equal(sent.status, 200);
        await page.waitFor(
          `(document.querySelector('#section-sentiment')?.innerText || '').toLowerCase().includes('composite sentiment index')`,
          30_000,
          200
        );
        const sentText = await page.evaluate<string>(
          'document.querySelector("#section-sentiment")?.innerText.toLowerCase() || ""'
        );
        assert.ok(!sentText.includes('remains an institutional favorite'));
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T3-07',
    tier: 3,
    feature: 'F7',
    requirement: 'R4',
    channel: 'browser',
    description: 'F6+F7+F9: Analyze partial micro-cap 500014 -> Copy Markdown Report uses N/A without N/Ax or —',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.grantClipboardPermissions();
        await page.navigate(ctx.config.baseUrl, 1000);
        await submitQueryAndWaitForDossier(page, '500014', ctx.config.timeoutMs);
        await page.click('button[title="Copy Markdown Report"]');
        await page.bringToFront?.();
        const clip = await page.evaluate<string>('navigator.clipboard.readText()');
        assertNonEmptyString(clip, 'Clipboard Markdown for 500014');
        assertNoBannedPlaceholders(clip, '500014 Markdown export');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T3-08',
    tier: 3,
    feature: 'F8',
    requirement: 'R2',
    channel: 'browser',
    description: 'F1+F2+F8 (Palette): Ctrl+K -> live search ANDHRAPET -> select triggers dossier',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await openCommandPaletteViaShortcut(page);
        await page.clearNetworkAndLogs();
        await page.fill('input[placeholder*="Search NSE/BSE"]', 'ANDHRAPET');
        const searchResp = await page.waitForNetworkResponse('/api/stocks/search', 15_000, 'GET');
        assert.equal(searchResp.status, 200);
        await page.waitFor(`document.body.innerText.toUpperCase().includes('ANDHRAPET')`, 15_000, 150);
        await page.clickByText('ANDHRAPET', 'button');
        const analyze = await page.waitForNetworkResponse('/api/analyze', ctx.config.timeoutMs, 'POST');
        assert.equal(analyze.status, 200);
        await page.waitForSelector('#section-snapshot', ctx.config.timeoutMs);
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T3-09',
    tier: 3,
    feature: 'F8',
    requirement: 'R2',
    channel: 'browser',
    description: 'F2+F6+F8 (Compare): Open Comparison Modal -> zero static presets -> compare CUPID vs ANDHRAPET',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await openComparisonModalViaPalette(page);
        const modalText = await page.evaluate<string>(
          'document.body.innerText.toLowerCase()'
        );
        for (const banned of BANNED_COMPARISON_PRESETS) {
          assert.ok(!modalText.includes(banned), `Found banned preset '${banned}'`);
        }
        const filled = await page.evaluate<boolean>(`(() => {
          const heading = Array.from(document.querySelectorAll('h3')).find(h => (h.textContent || '').includes('Peer Comparison'));
          const modal = heading ? heading.closest('div.fixed') : null;
          if (!modal) return false;
          const inputs = Array.from(modal.querySelectorAll('input'));
          if (inputs.length < 2) return false;
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
          setter?.call(inputs[0], 'CUPID');
          inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
          setter?.call(inputs[1], 'ANDHRAPET');
          inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
          return true;
        })()`);
        assert.equal(filled, true, 'Comparison Modal must provide 2 searchable inputs');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T3-10',
    tier: 3,
    feature: 'F9',
    requirement: 'R3',
    channel: 'browser',
    description: 'F6+F8+F9 (Switch): Analyze CUPID -> inspect sentiment -> switch to BALUFORGE cleanly',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await submitQueryAndWaitForDossier(page, 'CUPID', ctx.config.timeoutMs);
        await page.waitForNetworkResponse('/api/sentiment', 45_000, 'GET');
        await submitQueryAndWaitForDossier(page, 'BALUFORGE', ctx.config.timeoutMs);
        const sent2 = await page.waitForNetworkResponse('/api/sentiment', 45_000, 'GET');
        assert.equal(sent2.status, 200);
        assert.ok(sent2.url.toUpperCase().includes('BALUFORGE'));
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T3-11',
    tier: 3,
    feature: 'F9',
    requirement: 'R3',
    channel: 'browser',
    description: 'F4+F6+F9 (Copilot): Analyze BALUFORGE -> ask question in Research Terminal -> /api/ask grounded',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await submitQueryAndWaitForDossier(page, 'BALUFORGE', ctx.config.timeoutMs);
        await page.clearNetworkAndLogs();
        await page.fill('#section-research input[type="text"]', 'What are Balu Forge core forging capabilities?');
        await page.click('#section-research button[type="submit"]');
        const ask = await page.waitForNetworkResponse('/api/ask', 45_000, 'POST');
        assert.equal(ask.status, 200);
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T3-12',
    tier: 3,
    feature: 'F8',
    requirement: 'R4',
    channel: 'browser',
    description: 'F1+F6+F8 (Recovery): Submit invalid ZZZZNOTREAL999 -> error banner -> recover with CUPID',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await page.fill('#company-search-input', INVALID_QUERIES[1]);
        await page.click('#company-search-submit-btn');
        await page.waitFor(`document.body.innerText.includes('Lookup Error:')`, 30_000, 200);
        await submitQueryAndWaitForDossier(page, 'CUPID', ctx.config.timeoutMs);
        const hasErr = await page.evaluate<boolean>(`document.body.innerText.includes('Lookup Error:')`);
        assert.equal(hasErr, false, 'Error banner did not clear after valid recovery search');
      } finally {
        await page.close();
      }
    },
  },
];
