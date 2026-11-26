import { findBrowserExecutable } from './helpers/cdp';
import { checkPythonAvailable } from './helpers/cli';
import { checkServerReady } from './helpers/http';
import {
  ALL_E2E_TESTS,
  countByTier,
  createManagedHarness,
  executeTestCase,
  filterE2ETests,
} from './registry';
import type { FeatureId, RunConfig, RunSummary, TestCaseResult, TierId } from './types';

function parseTiers(raw: string): TierId[] {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'all') return [1, 2, 3, 4];
  const parts = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
  const tiers: TierId[] = [];
  for (const p of parts) {
    const n = Number(p);
    if (n !== 1 && n !== 2 && n !== 3 && n !== 4) {
      throw new Error(`Invalid tier '${p}'. Expected 1, 2, 3, 4, or all.`);
    }
    if (!tiers.includes(n)) tiers.push(n);
  }
  if (tiers.length === 0) {
    throw new Error('At least one tier must be specified.');
  }
  return tiers.sort((a, b) => a - b);
}

function parseFeature(raw: string): FeatureId {
  const upper = raw.trim().toUpperCase();
  if (!/^F[1-9]$/.test(upper)) {
    throw new Error(`Invalid feature '${raw}'. Expected F1..F9.`);
  }
  return upper as FeatureId;
}

function parseArgs(argv: string[]): RunConfig {
  let baseUrl = process.env.E2E_BASE_URL || 'http://localhost:3001';
  let tiersRaw: string | null = null;
  let feature: FeatureId | undefined;
  let browser = process.env.E2E_BROWSER === '1';
  let browserPath = process.env.E2E_BROWSER_PATH;
  let timeoutMs = 60_000;
  let dryRun = false;
  let json = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--browser') {
      browser = true;
    } else if (arg === '--json') {
      json = true;
    } else if (arg === '--tier') {
      const next = argv[++i];
      if (!next) throw new Error('Missing value for --tier');
      tiersRaw = next;
    } else if (arg.startsWith('--tier=')) {
      tiersRaw = arg.slice('--tier='.length);
    } else if (arg === '--feature') {
      const next = argv[++i];
      if (!next) throw new Error('Missing value for --feature');
      feature = parseFeature(next);
    } else if (arg.startsWith('--feature=')) {
      feature = parseFeature(arg.slice('--feature='.length));
    } else if (arg === '--base-url') {
      const next = argv[++i];
      if (!next) throw new Error('Missing value for --base-url');
      baseUrl = next;
    } else if (arg.startsWith('--base-url=')) {
      baseUrl = arg.slice('--base-url='.length);
    } else if (arg === '--browser-path') {
      const next = argv[++i];
      if (!next) throw new Error('Missing value for --browser-path');
      browserPath = next;
    } else if (arg.startsWith('--browser-path=')) {
      browserPath = arg.slice('--browser-path='.length);
    } else if (arg === '--timeout-ms') {
      const next = argv[++i];
      if (!next) throw new Error('Missing value for --timeout-ms');
      const parsed = Number(next);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error(`Invalid --timeout-ms value '${next}'`);
      }
      timeoutMs = parsed;
    } else if (arg.startsWith('--timeout-ms=')) {
      const val = arg.slice('--timeout-ms='.length);
      const parsed = Number(val);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error(`Invalid --timeout-ms value '${val}'`);
      }
      timeoutMs = parsed;
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        [
          'Financialist Opaque-Box E2E Test Runner',
          '',
          'Usage:',
          '  bun run tests/e2e/run.ts [options]',
          '',
          'Options:',
          '  --dry-run               Validate harness, tier counts, Python & browser discovery',
          '  --tier <1|2|3|4|all>    Select tiers (comma-separated allowed; default: 1,2,3 or all with --browser)',
          '  --feature <F1..F9>      Filter tests to a single feature',
          '  --base-url <url>        Target server URL (default: http://localhost:3001)',
          '  --browser               Enable headless CDP browser tests',
          '  --browser-path <path>   Explicit Edge/Chrome executable path',
          '  --timeout-ms <ms>       Per-test timeout in ms (default: 60000)',
          '  --json                  Emit JSON summary',
        ].join('\n')
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument '${arg}'. Pass --help for usage.`);
    }
  }

  // Validate URL format
  new URL(baseUrl);

  const tiers = tiersRaw
    ? parseTiers(tiersRaw)
    : browser
      ? ([1, 2, 3, 4] as TierId[])
      : ([1, 2, 3] as TierId[]);

  if (tiers.includes(4) && !dryRun && !browser) {
    browser = true;
  }

  return {
    baseUrl,
    tiers,
    feature,
    browser,
    browserPath,
    timeoutMs,
    dryRun,
    json,
  };
}

async function main(): Promise<void> {
  const startAll = Date.now();
  const config = parseArgs(process.argv.slice(2));
  const selected = filterE2ETests(ALL_E2E_TESTS, config.tiers, config.feature);
  const countsByTier = countByTier(selected);

  if (config.dryRun) {
    const pyCheck = checkPythonAvailable();
    const browserExe = findBrowserExecutable(config.browserPath);
    const serverCheck = await checkServerReady(config.baseUrl, 4_000);

    if (!pyCheck.available) {
      throw new Error(`Python unavailable in dry-run check: ${pyCheck.version}`);
    }
    if ((config.browser || config.tiers.includes(4)) && !browserExe) {
      throw new Error('Browser executable not found for --browser / Tier 4');
    }

    const drySummary: RunSummary = {
      dryRun: true,
      baseUrl: config.baseUrl,
      tiers: config.tiers,
      feature: config.feature,
      browserEnabled: config.browser,
      countsByTier,
      totalSelected: selected.length,
      passed: 0,
      failed: 0,
      skipped: selected.length,
      durationMs: Date.now() - startAll,
      results: selected.map((tc) => ({
        id: tc.id,
        tier: tc.tier,
        feature: tc.feature,
        requirement: tc.requirement,
        channel: tc.channel,
        description: tc.description,
        status: 'skipped',
        durationMs: 0,
        details: 'Dry-run',
      })),
    };

    if (config.json) {
      console.log(JSON.stringify(drySummary, null, 2));
    } else {
      console.log('=== Financialist E2E Dry-Run ===');
      console.log(`Base URL   : ${config.baseUrl} (reachable=${serverCheck.reachable}, status=${serverCheck.status})`);
      console.log(`Python     : ${pyCheck.version}`);
      console.log(`Browser    : ${browserExe || 'not found'}`);
      console.log(`Tiers      : ${config.tiers.join(', ')}${config.feature ? ` | Feature: ${config.feature}` : ''}`);
      console.log(
        `Test Counts: Tier 1 = ${countsByTier[1]}, Tier 2 = ${countsByTier[2]}, Tier 3 = ${countsByTier[3]}, Tier 4 = ${countsByTier[4]}, Total = ${selected.length}`
      );
    }
    process.exit(0);
  }

  // Live mode precondition checks
  const needsHttpOrBrowser = selected.some((t) => t.channel === 'http' || t.channel === 'browser');
  if (needsHttpOrBrowser) {
    const readiness = await checkServerReady(config.baseUrl, 5_000);
    if (!readiness.reachable) {
      throw new Error(
        `Target server ${config.baseUrl} is not ready (status=${readiness.status}${readiness.error ? `, error=${readiness.error}` : ''})`
      );
    }
  }

  if (config.browser) {
    const exe = findBrowserExecutable(config.browserPath);
    if (!exe) {
      throw new Error('Headless browser requested (--browser) but no Edge/Chrome executable was found.');
    }
  }

  const harness = createManagedHarness(config);
  const results: TestCaseResult[] = [];

  const sigHandler = async () => {
    await harness.cleanup();
    process.exit(130);
  };
  process.once('SIGINT', sigHandler);
  process.once('SIGTERM', sigHandler);

  try {
    for (const tc of selected) {
      const res = await executeTestCase(tc, harness.context);
      results.push(res);
      if (!config.json) {
        const tag =
          res.status === 'passed' ? 'PASS' : res.status === 'skipped' ? 'SKIP' : 'FAIL';
        console.log(
          `[${tag}] ${res.id} (${res.feature}/${res.requirement}/${res.channel}, ${res.durationMs}ms) - ${res.description}`
        );
        if (res.error) {
          console.log(`       -> ${res.error}`);
        }
      }
    }
  } finally {
    await harness.cleanup();
    process.removeListener('SIGINT', sigHandler);
    process.removeListener('SIGTERM', sigHandler);
  }

  const passed = results.filter((r) => r.status === 'passed').length;
  const failed = results.filter((r) => r.status === 'failed').length;
  const skipped = results.filter((r) => r.status === 'skipped').length;

  const summary: RunSummary = {
    dryRun: false,
    baseUrl: config.baseUrl,
    tiers: config.tiers,
    feature: config.feature,
    browserEnabled: config.browser,
    countsByTier,
    totalSelected: selected.length,
    passed,
    failed,
    skipped,
    durationMs: Date.now() - startAll,
    results,
  };

  if (config.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log('');
    console.log(
      `Summary: total=${summary.totalSelected}, passed=${passed}, failed=${failed}, skipped=${skipped}, duration=${summary.durationMs}ms`
    );
  }

  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(`[E2E Runner Error] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
