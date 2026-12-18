import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, expect, test } from 'bun:test';
import {
  ALL_E2E_TESTS,
  countByTier,
  createManagedHarness,
  executeTestCase,
  filterE2ETests,
} from './registry';
import type { FeatureId, RunConfig, TierId } from './types';

function parseEnvTiers(): TierId[] {
  const raw = (process.env.E2E_TIERS || '').trim().toLowerCase();
  if (!raw || raw === 'all') {
    return process.env.E2E_BROWSER === '1' ? [1, 2, 3, 4] : [1, 2, 3];
  }
  const parsed = raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n): n is TierId => n === 1 || n === 2 || n === 3 || n === 4);
  return parsed.length > 0 ? parsed : [1, 2, 3];
}

const isLiveEnabled = process.env.E2E_RUN === '1';

describe('Financialist Opaque-Box E2E Registry', () => {
  test('registers exact 4-tier test matrix counts (54 + 54 + 12 + 12 = 132)', () => {
    const counts = countByTier(ALL_E2E_TESTS);
    expect(counts[1]).toBe(54);
    expect(counts[2]).toBe(54);
    expect(counts[3]).toBe(12);
    expect(counts[4]).toBe(12);
    expect(ALL_E2E_TESTS.length).toBe(132);
  });

  if (!isLiveEnabled) {
    test('live E2E execution is gated until E2E_RUN=1 is set', () => {
      assert.equal(ALL_E2E_TESTS.length, 132);
    });
  }
});

if (isLiveEnabled) {
  const featureEnv = process.env.E2E_FEATURE?.trim().toUpperCase();
  const featureFilter =
    featureEnv && /^F[1-9]$/.test(featureEnv) ? (featureEnv as FeatureId) : undefined;

  const config: RunConfig = {
    baseUrl: process.env.E2E_BASE_URL || 'http://localhost:3001',
    tiers: parseEnvTiers(),
    feature: featureFilter,
    browser: process.env.E2E_BROWSER === '1',
    browserPath: process.env.E2E_BROWSER_PATH,
    timeoutMs: Number(process.env.E2E_TIMEOUT_MS || '60000'),
    dryRun: false,
    json: false,
  };

  const selected = filterE2ETests(ALL_E2E_TESTS, config.tiers, config.feature);
  const harness = createManagedHarness(config);

  describe('Financialist Live E2E Execution', () => {
    for (const tc of selected) {
      test(
        `${tc.id} [${tc.feature}/${tc.requirement}] ${tc.description}`,
        async () => {
          const res = await executeTestCase(tc, harness.context);
          if (res.status === 'failed') {
            throw new Error(res.error || `${tc.id} failed`);
          }
        },
        { timeout: Math.max(config.timeoutMs, 95_000) }
      );
    }

    test('E2E teardown cleans up CDP browser process & temp directory', async () => {
      await harness.cleanup();
      expect(fs.existsSync(harness.context.tempDir)).toBe(false);
    });
  });
}
