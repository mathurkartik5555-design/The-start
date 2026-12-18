export type TierId = 1 | 2 | 3 | 4;

export type FeatureId = 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6' | 'F7' | 'F8' | 'F9';

export type ChannelType = 'http' | 'cli' | 'browser' | 'static';

export type TestStatus = 'passed' | 'failed' | 'skipped';

export interface RunConfig {
  baseUrl: string;
  tiers: TierId[];
  feature?: FeatureId;
  browser: boolean;
  browserPath?: string;
  screenshotDir?: string;
  timeoutMs: number;
  dryRun: boolean;
  json: boolean;
}

export interface NetworkRecord {
  requestId: string;
  url: string;
  method: string;
  resourceType: string;
  status?: number;
  statusText?: string;
  failed?: boolean;
  errorText?: string;
  canceled?: boolean;
}

export interface BrowserPageHandle {
  navigate(url: string, waitMs?: number): Promise<void>;
  setViewport(width: number, height: number): Promise<void>;
  evaluate<T = unknown>(expression: string): Promise<T>;
  waitFor(expression: string, timeoutMs?: number, pollMs?: number): Promise<void>;
  waitForSelector(selector: string, timeoutMs?: number): Promise<void>;
  fill(selector: string, value: string): Promise<void>;
  typeSlow(selector: string, value: string, delayMs?: number): Promise<void>;
  click(selector: string): Promise<void>;
  clickByText(text: string, selector?: string): Promise<void>;
  pressKey(key: string, modifiers?: number): Promise<void>;
  getBodyText(): Promise<string>;
  getOuterHtml(): Promise<string>;
  exists(selector: string): Promise<boolean>;
  isDisabled(selector: string): Promise<boolean>;
  clearNetworkAndLogs(): void;
  getConsoleErrors(): string[];
  getPageErrors(): string[];
  getNetworkResponses(): NetworkRecord[];
  waitForNetworkResponse(
    urlSubstring: string,
    timeoutMs?: number,
    method?: string
  ): Promise<NetworkRecord>;
  grantClipboardPermissions(): Promise<void>;
  bringToFront?(): Promise<void>;
  captureScreenshot(filePath: string, fullPage?: boolean): Promise<string>;
  setEmulatedMedia(features?: Array<{ name: string; value: string }>): Promise<void>;
  close(): Promise<void>;
}

export interface TestContext {
  config: RunConfig;
  tempDir: string;
  reportCache: Map<string, { json: Record<string, unknown>; markdown: string; outputDir: string }>;
  analyzeCache: Map<string, Record<string, unknown>>;
  openPage(): Promise<BrowserPageHandle>;
}

export interface TestCaseResult {
  id: string;
  tier: TierId;
  feature: FeatureId;
  requirement: string;
  channel: ChannelType;
  description: string;
  status: TestStatus;
  durationMs: number;
  error?: string;
  details?: string;
}

export interface E2ETestCase {
  id: string;
  tier: TierId;
  feature: FeatureId;
  requirement: string;
  channel: ChannelType;
  description: string;
  requiresBrowser: boolean;
  run: (ctx: TestContext) => Promise<void>;
}

export interface RunSummary {
  dryRun: boolean;
  baseUrl: string;
  tiers: TierId[];
  feature?: FeatureId;
  browserEnabled: boolean;
  countsByTier: Record<TierId, number>;
  totalSelected: number;
  passed: number;
  failed: number;
  skipped: number;
  durationMs: number;
  results: TestCaseResult[];
}
