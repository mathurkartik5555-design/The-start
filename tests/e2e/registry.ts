import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CdpBrowser } from './helpers/cdp';
import { tier1Tests } from './suites/tier1_features';
import { tier2Tests } from './suites/tier2_boundaries';
import { tier3Tests } from './suites/tier3_cross_feature';
import { tier4Tests } from './suites/tier4_browser_e2e';
import { tier5VisualRedesignTests } from './suites/tier5_visual_redesign';
import type {
  E2ETestCase,
  FeatureId,
  RunConfig,
  TestCaseResult,
  TestContext,
  TierId,
} from './types';

export const ALL_E2E_TESTS: E2ETestCase[] = [
  ...tier1Tests,
  ...tier2Tests,
  ...tier3Tests,
  ...tier4Tests,
  ...tier5VisualRedesignTests,
];

export function filterE2ETests(
  tests: E2ETestCase[],
  tiers: TierId[],
  feature?: FeatureId
): E2ETestCase[] {
  const tierSet = new Set<TierId>(tiers);
  return tests.filter((t) => {
    if (!tierSet.has(t.tier)) return false;
    if (feature && t.feature !== feature) return false;
    return true;
  });
}

export function countByTier(tests: E2ETestCase[]): Record<TierId, number> {
  const counts: Record<TierId, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const t of tests) {
    counts[t.tier] = (counts[t.tier] ?? 0) + 1;
  }
  return counts;
}

export interface ManagedTestHarness {
  context: TestContext;
  cleanup: () => Promise<void>;
}

export function createManagedHarness(config: RunConfig): ManagedTestHarness {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fin-e2e-run-'));
  let browserPromise: Promise<CdpBrowser> | null = null;
  let browserInstance: CdpBrowser | null = null;

  const getBrowser = async (): Promise<CdpBrowser> => {
    if (!browserPromise) {
      browserPromise = CdpBrowser.launch(config.browserPath).then((b) => {
        browserInstance = b;
        return b;
      });
    }
    return browserPromise;
  };

  const context: TestContext = {
    config,
    tempDir,
    reportCache: new Map(),
    analyzeCache: new Map(),
    async openPage() {
      const browser = await getBrowser();
      return browser.openPage();
    },
  };

  const cleanup = async (): Promise<void> => {
    if (browserInstance) {
      await browserInstance.close();
      browserInstance = null;
      browserPromise = null;
    } else if (browserPromise) {
      try {
        const b = await browserPromise;
        await b.close();
      } catch {
        // ignore failed launch
      }
      browserPromise = null;
    }

    try {
      fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
    } catch {
      // ignore
    }
  };

  return { context, cleanup };
}

export async function executeTestCase(
  tc: E2ETestCase,
  ctx: TestContext
): Promise<TestCaseResult> {
  const start = Date.now();
  if (tc.requiresBrowser && !ctx.config.browser) {
    return {
      id: tc.id,
      tier: tc.tier,
      feature: tc.feature,
      requirement: tc.requirement,
      channel: tc.channel,
      description: tc.description,
      status: 'skipped',
      durationMs: Date.now() - start,
      details: 'Requires --browser flag (or E2E_BROWSER=1)',
    };
  }

  try {
    await tc.run(ctx);
    return {
      id: tc.id,
      tier: tc.tier,
      feature: tc.feature,
      requirement: tc.requirement,
      channel: tc.channel,
      description: tc.description,
      status: 'passed',
      durationMs: Date.now() - start,
    };
  } catch (err) {
    return {
      id: tc.id,
      tier: tc.tier,
      feature: tc.feature,
      requirement: tc.requirement,
      channel: tc.channel,
      description: tc.description,
      status: 'failed',
      durationMs: Date.now() - start,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
