import assert from 'node:assert/strict';
import {
  BANNED_COMPARISON_PRESETS,
  BANNED_LANDING_UI_TEXTS,
  OLD_QUICK_PILL_SYMBOLS,
} from '../fixtures/equities';
import { assertNoBannedPlaceholders } from './assertions';
import type { BrowserPageHandle } from '../types';

export async function assertLandingCleanDom(page: BrowserPageHandle): Promise<void> {
  const bodyText = await page.getBodyText();
  const lower = bodyText.toLowerCase();

  for (const banned of BANNED_LANDING_UI_TEXTS) {
    assert.ok(
      !lower.includes(banned.toLowerCase()),
      `Landing DOM still contains banned static text '${banned}'`
    );
  }

  // Ensure no "Quick:" pill bar with preset stock buttons
  const hasQuickBar = await page.evaluate<boolean>(`(() => {
    const body = document.body.innerText || '';
    if (/\\bQUICK:\\b/i.test(body)) {
      const buttons = Array.from(document.querySelectorAll('button')).map(b => (b.textContent || '').trim());
      const hits = ${JSON.stringify(OLD_QUICK_PILL_SYMBOLS)}.filter(sym => buttons.includes(sym));
      return hits.length >= 2;
    }
    return false;
  })()`);
  assert.equal(hasQuickBar, false, 'Landing DOM still renders Quick: preset stock pills');
}

export async function typeInSearchAndWaitForDropdown(
  page: BrowserPageHandle,
  query: string,
  expectedTextPattern: string,
  timeoutMs: number = 20_000
): Promise<void> {
  await page.clearNetworkAndLogs();
  await page.fill('#company-search-input', query);
  const net = await page.waitForNetworkResponse('/api/stocks/search', timeoutMs, 'GET');
  assert.equal(net.status, 200, `Expected /api/stocks/search HTTP 200, got ${String(net.status)}`);

  await page.waitFor(
    `(() => {
      const txt = document.body.innerText || '';
      return new RegExp(${JSON.stringify(expectedTextPattern)}, 'i').test(txt);
    })()`,
    timeoutMs,
    200
  );
}

export async function submitQueryAndWaitForDossier(
  page: BrowserPageHandle,
  query: string,
  timeoutMs: number = 90_000
): Promise<void> {
  await page.clearNetworkAndLogs();
  await page.fill('#company-search-input', query);
  await page.click('#company-search-submit-btn');

  const analyzeResp = await page.waitForNetworkResponse('/api/analyze', timeoutMs, 'POST');
  assert.equal(
    analyzeResp.status,
    200,
    `POST /api/analyze for '${query}' returned HTTP ${String(analyzeResp.status)}`
  );

  await page.waitForSelector('#section-snapshot', timeoutMs);
  await page.waitForSelector('#section-governance', timeoutMs);
  await page.waitForSelector('#section-sentiment', timeoutMs);
}

export async function openCommandPaletteViaShortcut(page: BrowserPageHandle): Promise<void> {
  // Activate CDP page and ensure window focus so headless Ctrl+K is delivered reliably after modal unmounts
  await page.bringToFront?.();
  await page.evaluate(
    'window.focus?.(); if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); document.body?.focus?.();'
  );
  // Ctrl+K (modifiers = 2 for Ctrl in CDP)
  await page.pressKey('k', 2);
  await page.waitForSelector('input[placeholder*="Search NSE/BSE"]', 5_000);
}

export async function openComparisonModalViaPalette(page: BrowserPageHandle): Promise<void> {
  await openCommandPaletteViaShortcut(page);
  await page.clickByText('Compare Direct Peers', 'button');
  await page.waitFor(
    `document.body.innerText.includes('Peer Comparison')`,
    5_000,
    150
  );
}

export async function copyMarkdownAndReadClipboard(
  page: BrowserPageHandle,
  expectedSubstrings: string[],
  timeoutMs: number = 5_000
): Promise<string> {
  await page.bringToFront?.();
  await page.evaluate('navigator.clipboard.writeText("").catch(() => {})');
  await page.click('button[title="Copy Markdown Report"]');
  await page.bringToFront?.();
  await page.waitFor(
    `navigator.clipboard.readText().then((t) => ${JSON.stringify(expectedSubstrings)}.every((s) => t.includes(s)))`,
    timeoutMs,
    120
  );
  return page.evaluate<string>('navigator.clipboard.readText()');
}

export async function fillAndSubmitComparisonModal(
  page: BrowserPageHandle,
  tickerA: string,
  tickerB: string,
  timeoutMs: number = 90_000
): Promise<void> {
  const modalText = await page.evaluate<string>(`(() => {
    const heading = Array.from(document.querySelectorAll('h1, h2, h3, h4')).find(
      (h) => (h.textContent || '').includes('Peer Comparison')
    );
    const modal = heading ? heading.closest('div.fixed, [role="dialog"]') : null;
    return modal ? (modal.innerText || '').toLowerCase() : '';
  })()`);
  assert.ok(modalText.length > 0, 'Comparison Modal container not found');
  for (const banned of BANNED_COMPARISON_PRESETS) {
    assert.ok(!modalText.includes(banned), `Comparison Modal contains banned preset '${banned}'`);
  }

  await page.clearNetworkAndLogs();
  const filled = await page.evaluate<boolean>(`(() => {
    const heading = Array.from(document.querySelectorAll('h1, h2, h3, h4')).find(
      (h) => (h.textContent || '').includes('Peer Comparison')
    );
    const modal = heading ? heading.closest('div.fixed, [role="dialog"]') : null;
    if (!modal) return false;
    const inputs = Array.from(modal.querySelectorAll('input'));
    if (inputs.length < 2) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
    inputs[0].focus();
    setter?.call(inputs[0], ${JSON.stringify(tickerA)});
    inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
    inputs[0].dispatchEvent(new Event('change', { bubbles: true }));
    inputs[1].focus();
    setter?.call(inputs[1], ${JSON.stringify(tickerB)});
    inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
    inputs[1].dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  assert.equal(filled, true, 'Comparison Modal must provide 2 searchable inputs');

  // If M4 renders modal-scoped live autocomplete dropdown items, select matching options
  await new Promise((r) => setTimeout(r, 450));
  await page.evaluate(`(() => {
    const heading = Array.from(document.querySelectorAll('h1, h2, h3, h4')).find(
      (h) => (h.textContent || '').includes('Peer Comparison')
    );
    const modal = heading ? heading.closest('div.fixed, [role="dialog"]') : null;
    if (!modal) return;
    const buttons = Array.from(modal.querySelectorAll('button'));
    for (const ticker of [${JSON.stringify(tickerA)}, ${JSON.stringify(tickerB)}]) {
      const opt = buttons.find((b) => {
        const txt = (b.textContent || '').toUpperCase();
        return txt.includes(ticker.toUpperCase()) && !txt.includes('COMPARE');
      });
      if (opt) opt.click();
    }
  })()`);

  await page.clearNetworkAndLogs();
  const clickedSubmit = await page.evaluate<boolean>(`(() => {
    const heading = Array.from(document.querySelectorAll('h1, h2, h3, h4')).find(
      (h) => (h.textContent || '').includes('Peer Comparison')
    );
    const modal = heading ? heading.closest('div.fixed, [role="dialog"]') : null;
    if (!modal) return false;
    const buttons = Array.from(modal.querySelectorAll('button'));
    const submitBtn = buttons.find((b) => /compare/i.test(b.textContent || '') && !b.disabled);
    if (!submitBtn) return false;
    submitBtn.scrollIntoView({ block: 'center' });
    submitBtn.click();
    return true;
  })()`);
  assert.equal(clickedSubmit, true, 'Comparison Modal submit button ("Compare") not found or disabled');

  const analyzeResp = await page.waitForNetworkResponse('/api/analyze', timeoutMs, 'POST');
  assert.equal(
    analyzeResp.status,
    200,
    `Comparison POST /api/analyze for ${tickerA} vs ${tickerB} returned HTTP ${String(analyzeResp.status)}`
  );

  await page.waitForSelector('#section-snapshot', timeoutMs);
  await page.waitFor(
    `(() => {
      const body = (document.body.innerText || '').toUpperCase();
      return body.includes(${JSON.stringify(tickerA.toUpperCase())}) || body.includes(${JSON.stringify(tickerB.toUpperCase())});
    })()`,
    15_000,
    200
  );
  const snapshotText = await page.evaluate<string>(
    'document.querySelector("#section-snapshot")?.innerText || document.body.innerText || ""'
  );
  assertNoBannedPlaceholders(snapshotText, `Comparison ${tickerA} vs ${tickerB}`);
}
