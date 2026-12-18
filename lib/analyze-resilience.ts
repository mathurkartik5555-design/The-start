import { CompanyAnalysis } from '@/lib/types';
import { normalizeCompanyAnalysis, sanitizeTickerSymbol } from '@/lib/normalize-analysis';
import type { AuditedFundamentals, AuditedMarketStats } from '@/lib/market-data';

export interface PythonResearchReport {
  metadata?: {
    query?: string;
    resolved_ticker?: string;
    bse_scrip_code?: string | null;
    bse_scrip_id?: string | null;
    exchange?: string;
    generated_at?: string;
    version?: string;
  };
  profile?: {
    company_name?: string;
    symbol?: string;
    nse_ticker?: string | null;
    bse_ticker?: string | null;
    bse_scrip_code?: string | null;
    bse_scrip_id?: string | null;
    exchange?: string;
    sector?: string;
    industry?: string;
    market_cap_category?: 'Large Cap' | 'Mid Cap' | 'Small Cap' | 'Micro Cap' | 'N/A';
    description?: string;
    isin?: string | null;
    website?: string | null;
  };
  market_data?: {
    current_price?: number | null;
    previous_close?: number | null;
    change_amount?: number | null;
    change_percent?: number | null;
    day_high?: number | null;
    day_low?: number | null;
    fifty_two_week_high?: number | null;
    fifty_two_week_low?: number | null;
    volume?: number | null;
    return_1m_percent?: number | null;
    return_1y_percent?: number | null;
    currency?: string;
  };
  technicals?: {
    sma_20?: number | null;
    sma_50?: number | null;
    sma_200?: number | null;
    rsi_14?: number | null;
    distance_from_52w_high_percent?: number | null;
    distance_from_52w_low_percent?: number | null;
    momentum_trend?: string | null;
  } | null;
  fundamentals?: {
    market_cap_cr?: number | null;
    pe_ratio?: number | null;
    pb_ratio?: number | null;
    book_value_rs?: number | null;
    dividend_yield_percent?: number | null;
    roce_percent?: number | null;
    roe_percent?: number | null;
    face_value_rs?: number | null;
    eps_rs?: number | null;
    debt_to_equity?: number | null;
    borrowings_cr?: number | null;
    net_worth_cr?: number | null;
  };
  financial_statements?: {
    revenue_latest_cr?: number | null;
    revenue_growth_yoy_percent?: number | null;
    opm_percent?: number | null;
    pat_latest_cr?: number | null;
    pat_growth_yoy_percent?: number | null;
    cfo_latest_cr?: number | null;
    capex_latest_cr?: number | null;
    free_cash_flow_cr?: number | null;
    annual_series?: Array<{
      year?: string;
      sales_cr?: number | null;
      opm_percent?: number | null;
      net_profit_cr?: number | null;
      eps?: number | null;
    }>;
  };
  valuation_assessment?: {
    verdict?: string;
    summary?: string;
    ev_cr?: number | null;
    ev_ebitda?: number | null;
    interest_coverage?: number | null;
    analyst_target_mean?: number | null;
    analyst_count?: number | null;
    peers?: Array<{
      peer_name?: string;
      cmp?: number | null;
      pe?: number | null;
      market_cap_cr?: number | null;
      roce_percent?: number | null;
    }>;
  };
  filings_and_actions?: {
    shareholding?: {
      promoter_percent?: number | null;
      fii_percent?: number | null;
      dii_percent?: number | null;
      public_percent?: number | null;
      pledged_percent?: number | null;
    };
    recent_actions?: Array<{
      action_type?: string;
      date?: string | null;
      description?: string;
    }>;
    data_status?: string;
  };
  news_and_catalysts?: Array<{
    title?: string;
    source?: string;
    published_at?: string;
    url?: string | null;
    sentiment_tag?: 'Bullish' | 'Bearish' | 'Neutral';
  }>;
  executive_synthesis?: {
    investment_thesis?: string;
    strengths?: string[];
    key_risks?: string[];
    outlook?: string;
  };
}

export const GEMINI_MODEL_CHAIN = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-3-flash-preview',
] as const;

export function formatCr(val: number | null | undefined): string {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })} Cr`;
  }
  return 'N/A';
}

export function formatPct(val: number | null | undefined): string {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return `${val.toFixed(2)}%`;
  }
  return 'N/A';
}

export function formatSignedPct(val: number | null | undefined): string {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return `${val >= 0 ? '+' : ''}${val.toFixed(2)}%`;
  }
  return 'N/A';
}

export function formatRatio(val: number | null | undefined, suffix: string = ''): string {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return `${val.toFixed(2)}${suffix}`;
  }
  return 'N/A';
}

const UNVERIFIED_TOKEN_SET = new Set([
  'n/a',
  '—',
  '-',
  'not available',
  'unknown',
  'unverified',
  'none',
  'nil',
  'unavailable',
  'n/ax',
  '—x',
  'live',
  'audited',
  'audited annual',
]);

export function sanitizeScrapedText(text: string | null | undefined): string {
  if (typeof text !== 'string') return '';
  let cleaned = text.trim();
  if (!cleaned) return '';
  cleaned = cleaned
    .replace(/₹\s*\.\.\.\s*Cr/gi, 'N/A')
    .replace(/\+\s*\.\.\.\s*%/g, 'N/A')
    .replace(/\.\.\.\s*%/g, 'N/A')
    .replace(/\.\.\.\s*x\b/gi, 'N/A')
    .replace(/\bN\/Ax\b/gi, 'N/A')
    .replace(/—x\b/gi, 'N/A')
    .replace(/\bAudited Annual\b/gi, 'Audited Filing')
    .replace(/(^|\n|\r|\||:\s*)\s*—\s*(?=$|\n|\r|\||x\b)/gim, '$1N/A')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned === '—') return 'N/A';
  return cleaned;
}

export function firstValid(...vals: Array<string | null | undefined>): string {
  for (const v of vals) {
    if (typeof v !== 'string') continue;
    const t = v.trim();
    const lower = t.toLowerCase();
    if (
      !t ||
      UNVERIFIED_TOKEN_SET.has(lower) ||
      /^(?:₹\s*)?[+-]?\.\.\.(?:\s*Cr|[%x])?$/i.test(t) ||
      (t.length < 30 && t.includes('...'))
    ) {
      continue;
    }
    return t;
  }
  return 'N/A';
}

function extractBalancedJsonObjects(text: string): string[] {
  const objects: string[] = [];
  let depth = 0;
  let inString = false;
  let escaped = false;
  let startIdx = -1;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (depth > 0 && inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (depth > 0 && ch === '"') {
      inString = true;
      continue;
    }

    if (ch === '{') {
      if (depth === 0) {
        startIdx = i;
      }
      depth++;
    } else if (ch === '}' && depth > 0) {
      depth--;
      if (depth === 0 && startIdx !== -1) {
        objects.push(text.slice(startIdx, i + 1));
        startIdx = -1;
      }
    }
  }

  return objects;
}

function tryStrictParseObject(raw: string): (CompanyAnalysis & { error?: string }) | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as CompanyAnalysis & { error?: string };
    }
  } catch {
    // fall through
  }
  return null;
}

function scoreParsedObject(obj: Record<string, unknown>, rawLen: number): number {
  let score = 0;
  if (typeof obj.tickerSymbol === 'string') score += 50;
  if (obj.section1 && typeof obj.section1 === 'object') score += 100;
  if (obj.section2 && typeof obj.section2 === 'object') score += 100;
  if (obj.section4 && typeof obj.section4 === 'object') score += 100;
  if (obj.section5 && typeof obj.section5 === 'object') score += 100;
  if (typeof obj.error === 'string' && obj.error.trim()) score += 80;
  return score * 1000000 + rawLen;
}

export function safeParseAnalysisJson(rawText: string): CompanyAnalysis & { error?: string } {
  const cleaned = rawText.trim();

  // 1. Direct strict parse if the entire response is valid JSON
  const direct = tryStrictParseObject(cleaned);
  if (direct) return direct;

  // 2. Strip outer opening/closing code fence (handles B5: inner ``` inside JSON string values)
  let strippedOuter = '';
  if (/^```(?:json)?(?:\s|$)/i.test(cleaned) && /```\s*$/.test(cleaned)) {
    strippedOuter = cleaned
      .replace(/^```(?:json)?[ \t]*\r?\n?/i, '')
      .replace(/\r?\n?```[ \t]*$/, '')
      .trim();
    const outerParsed = tryStrictParseObject(strippedOuter);
    if (outerParsed) return outerParsed;
  }

  // 3. Prioritize ```json fenced blocks (handles B6: earlier non-JSON fence like ```text {v1} ```)
  const jsonTaggedBlocks = Array.from(
    cleaned.matchAll(/```json\b[ \t]*\r?\n?([\s\S]*?)```/gi)
  )
    .map((m) => (m[1] || '').trim())
    .filter(Boolean);

  for (const block of jsonTaggedBlocks) {
    const parsed = tryStrictParseObject(block);
    if (parsed) return parsed;
    const blockObjs = extractBalancedJsonObjects(block);
    for (const objStr of blockObjs) {
      const objParsed = tryStrictParseObject(objStr);
      if (objParsed) return objParsed;
    }
  }

  // 4. Collect strict-parsed candidates from generic fenced blocks and full-text balanced scanner (handles B7 & B5+preamble)
  const validCandidates: Array<{
    parsed: CompanyAnalysis & { error?: string };
    score: number;
  }> = [];

  const allFencedBlocks = Array.from(
    cleaned.matchAll(/```(?:[a-z0-9_-]*)[ \t]*\r?\n?([\s\S]*?)```/gi)
  )
    .map((m) => (m[1] || '').trim())
    .filter(Boolean);

  const scanTargets = [
    ...allFencedBlocks,
    ...(strippedOuter ? [strippedOuter] : []),
    cleaned,
  ];

  const seenSlices = new Set<string>();
  for (const target of scanTargets) {
    const directCandidate = tryStrictParseObject(target);
    if (directCandidate && !seenSlices.has(target)) {
      seenSlices.add(target);
      validCandidates.push({
        parsed: directCandidate,
        score: scoreParsedObject(directCandidate as unknown as Record<string, unknown>, target.length),
      });
    }
    for (const objStr of extractBalancedJsonObjects(target)) {
      if (seenSlices.has(objStr)) continue;
      seenSlices.add(objStr);
      const objParsed = tryStrictParseObject(objStr);
      if (objParsed) {
        validCandidates.push({
          parsed: objParsed,
          score: scoreParsedObject(objParsed as unknown as Record<string, unknown>, objStr.length),
        });
      }
    }
  }

  if (validCandidates.length > 0) {
    validCandidates.sort((a, b) => b.score - a.score);
    return validCandidates[0].parsed;
  }

  // 5. Fallback to jsonrepair on the best repair candidate when strict JSON.parse failed everywhere
  const repairCandidates: string[] = [];
  for (const block of jsonTaggedBlocks) {
    if (block.includes('{')) repairCandidates.push(block);
  }
  if (strippedOuter && strippedOuter.includes('{')) {
    repairCandidates.push(strippedOuter);
  }
  const openJsonFence = cleaned.match(/```json\b[ \t]*\r?\n?([\s\S]*)$/i);
  if (openJsonFence?.[1]?.includes('{')) {
    repairCandidates.push(openJsonFence[1].trim());
  }
  const openAnyFence = cleaned.match(/```(?:[a-z0-9_-]*)[ \t]*\r?\n?([\s\S]*)$/i);
  if (openAnyFence?.[1]?.includes('{')) {
    repairCandidates.push(openAnyFence[1].trim());
  }
  const balancedAll = extractBalancedJsonObjects(cleaned);
  if (balancedAll.length > 0) {
    balancedAll.sort((a, b) => b.length - a.length);
    repairCandidates.push(...balancedAll);
  }

  let bestToRepair = repairCandidates.find((c) => c.trim().startsWith('{')) ?? '';
  if (!bestToRepair) {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      bestToRepair = cleaned.slice(firstBrace, lastBrace + 1);
    } else if (firstBrace !== -1) {
      bestToRepair = cleaned.slice(firstBrace);
    } else {
      bestToRepair = cleaned;
    }
  }

  const { jsonrepair } = require('jsonrepair') as typeof import('jsonrepair');
  const repaired = jsonrepair(bestToRepair);
  return JSON.parse(repaired);
}

function tryParseJsonErrorBody(message: string): { code?: number; status?: string; message?: string } | null {
  const firstBrace = message.indexOf('{');
  const lastBrace = message.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) return null;
  try {
    const parsed = JSON.parse(message.slice(firstBrace, lastBrace + 1));
    const inner = parsed?.error && typeof parsed.error === 'object' ? parsed.error : parsed;
    const rawCode = inner?.code;
    const code =
      typeof rawCode === 'number' && Number.isFinite(rawCode)
        ? rawCode
        : typeof rawCode === 'string' && /^\d{3}$/.test(rawCode.trim())
        ? Number(rawCode.trim())
        : undefined;
    return {
      code,
      status: typeof inner?.status === 'string' ? inner.status : undefined,
      message: typeof inner?.message === 'string' ? inner.message : undefined,
    };
  } catch {
    return null;
  }
}

export function isTransientGeminiError(err: unknown): boolean {
  if (!err) return false;

  const obj = typeof err === 'object' ? (err as Record<string, any>) : null;
  const rawMessage =
    typeof err === 'string'
      ? err
      : typeof obj?.message === 'string'
      ? obj.message
      : String(err);

  const parsedBody = tryParseJsonErrorBody(rawMessage);
  const numericCodes = [
    obj?.status,
    obj?.statusCode,
    obj?.code,
    obj?.error?.code,
    obj?.cause?.status,
    obj?.cause?.code,
    parsedBody?.code,
  ]
    .map((v) => {
      if (typeof v === 'number' && Number.isFinite(v)) return v;
      if (typeof v === 'string' && /^\d{3}$/.test(v.trim())) return Number(v.trim());
      return NaN;
    })
    .filter((v) => Number.isFinite(v));

  if (numericCodes.some((c) => [429, 500, 502, 503, 504].includes(c))) {
    return true;
  }

  const statusStrings = [
    obj?.status,
    obj?.statusText,
    obj?.error?.status,
    obj?.code,
    parsedBody?.status,
  ]
    .filter((v): v is string => typeof v === 'string')
    .map((s) => s.trim().toUpperCase());

  if (
    statusStrings.some((s) =>
      ['429', '500', '502', '503', '504', 'UNAVAILABLE', 'RESOURCE_EXHAUSTED', 'DEADLINE_EXCEEDED', 'INTERNAL', 'ABORTED'].includes(s)
    )
  ) {
    return true;
  }

  const combinedMsg = `${rawMessage} ${parsedBody?.message || ''}`.toLowerCase();
  const transientPhrases = [
    '503',
    '429',
    '500',
    '502',
    '504',
    'high demand',
    'overloaded',
    'currently experiencing high demand',
    'unavailable',
    'try again later',
    'rate limit',
    'resource exhausted',
    'quota',
    'econnreset',
    'etimedout',
    'econnrefused',
    'fetch failed',
    'network error',
    'socket hang up',
    'timed out',
    'deadline exceeded',
  ];

  return transientPhrases.some((phrase) => combinedMsg.includes(phrase));
}

function isToolUnsupportedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const obj = err as Record<string, any>;
  const rawMsg = String(obj?.message || err);
  const msg = rawMsg.toLowerCase();
  const parsedBody = tryParseJsonErrorBody(rawMsg);
  const statusCandidates = [
    obj?.status,
    obj?.statusCode,
    obj?.code,
    obj?.error?.code,
    obj?.error?.status,
    parsedBody?.code,
  ];
  const is400 = statusCandidates.some((v) => {
    if (typeof v === 'number') return v === 400;
    if (typeof v === 'string') {
      const trimmed = v.trim();
      return trimmed !== '' && Number(trimmed) === 400;
    }
    return false;
  });
  const innerStatus = String(obj?.error?.status || parsedBody?.status || '').toUpperCase();
  if (
    !is400 &&
    !msg.includes('invalid_argument') &&
    !msg.includes('unsupported') &&
    innerStatus !== 'INVALID_ARGUMENT'
  ) {
    return false;
  }
  return (
    msg.includes('google_search') ||
    msg.includes('googlesearch') ||
    msg.includes('search tool') ||
    msg.includes('tools') ||
    msg.includes('tool use')
  );
}

export interface GeminiGenerateRequest {
  model: string;
  contents: Array<{ role: string; parts: Array<{ text: string }> }>;
  config: {
    tools?: Array<{ googleSearch: Record<string, never> }>;
    temperature?: number;
  };
}

export interface GeminiGenerateResponse {
  text?: string;
  candidates?: Array<{
    groundingMetadata?: {
      groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
      webSearchQueries?: string[];
    };
  }>;
}

export interface GenerateAnalysisResilienceParams {
  generateFn: (req: GeminiGenerateRequest) => Promise<GeminiGenerateResponse>;
  prompt: string;
  models?: readonly string[];
  primaryMaxAttempts?: number;
  fallbackMaxAttempts?: number;
  baseDelayMs?: number;
  jitterMs?: number;
  temperature?: number;
  useGoogleSearch?: boolean;
  sleepFn?: (ms: number) => Promise<void>;
}

export interface GenerateAnalysisResilienceResult {
  parsed: CompanyAnalysis | null;
  extractedSources: { title: string; uri: string }[];
  webSearchQueries: string[];
  modelUsed: string | null;
  attemptsUsed: number;
  fallbackUsed: boolean;
  notFoundError?: string;
  lastError?: unknown;
}

function isNonEmptyObject(val: unknown): val is Record<string, unknown> {
  return Boolean(
    val &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      Object.keys(val as Record<string, unknown>).length > 0
  );
}

export function hasCoreAnalysisSections(raw: unknown): raw is CompanyAnalysis {
  if (!isNonEmptyObject(raw)) return false;
  const hasS1 = isNonEmptyObject(raw.section1);
  const hasS2 = isNonEmptyObject(raw.section2);
  const hasS4 = isNonEmptyObject(raw.section4);
  const hasS5 = isNonEmptyObject(raw.section5);
  return hasS1 && hasS2 && hasS4 && hasS5;
}

function isNotFoundErrorPayload(raw: unknown): raw is { error: string } {
  return Boolean(
    isNonEmptyObject(raw) &&
      typeof raw.error === 'string' &&
      raw.error.trim().length > 0 &&
      !raw.section1 &&
      !raw.section2
  );
}

const UNVERIFIED_FIELD_TOKENS = new Set([
  'n/a',
  'na',
  '—',
  '-',
  'not available',
  'unknown',
  'unverified',
  'none',
  'nil',
  'unavailable',
]);

function isBlankOrUnverifiedField(val: unknown, extraDefaults: readonly string[] = []): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  if (UNVERIFIED_FIELD_TOKENS.has(lower)) {
    return true;
  }
  return extraDefaults.some((d) => d.toLowerCase() === lower);
}

export function isUnverifiedAnalysisPayload(params: {
  rawParsed: unknown;
  parsedData: CompanyAnalysis;
  extractedSources: Array<{ title: string; uri: string }>;
  webSearchQueries: string[];
}): boolean {
  const { rawParsed, parsedData, extractedSources, webSearchQueries } = params;
  void webSearchQueries;

  const rawObj = isNonEmptyObject(rawParsed) ? rawParsed : {};
  const rawS2 = isNonEmptyObject(rawObj.section2) ? rawObj.section2 : {};
  const rawKm = isNonEmptyObject(rawS2.keyMetrics) ? rawS2.keyMetrics : {};
  const rawMetricValues = Object.values(rawKm);
  const normMetricValues = Object.values(parsedData.section2?.keyMetrics || {});

  const rawNoPriceOrMetrics =
    isBlankOrUnverifiedField(rawObj.currentPriceApprox) &&
    rawMetricValues.every((v) => isBlankOrUnverifiedField(v));

  const normNoPriceOrMetrics =
    isBlankOrUnverifiedField(parsedData.currentPriceApprox) &&
    normMetricValues.every((v) => isBlankOrUnverifiedField(v));

  // When zero grounding sources exist: if price and all keyMetrics are unverified,
  // reject as unverified even if Gemini guessed sector/industry/marketCapCategory or wrote refusal prose.
  if (extractedSources.length === 0) {
    return rawNoPriceOrMetrics && normNoPriceOrMetrics;
  }

  // Even when grounding sources exist, if ALL profile + price + keyMetrics fields are unverified, reject.
  const rawNoProfile =
    isBlankOrUnverifiedField(rawObj.sector, ['Indian Equities']) &&
    isBlankOrUnverifiedField(rawObj.industry, ['Diversified Operations']) &&
    isBlankOrUnverifiedField(rawObj.marketCapCategory);

  const normNoProfile =
    isBlankOrUnverifiedField(parsedData.sector, ['Indian Equities']) &&
    isBlankOrUnverifiedField(parsedData.industry, ['Diversified Operations']) &&
    isBlankOrUnverifiedField(parsedData.marketCapCategory);

  return rawNoPriceOrMetrics && normNoPriceOrMetrics && rawNoProfile && normNoProfile;
}

function resolveModelChain(overrideModels?: readonly string[]): string[] {
  if (overrideModels && overrideModels.length > 0) {
    return Array.from(new Set(overrideModels.map((m) => m.trim()).filter(Boolean)));
  }
  const envFallback = process.env.GEMINI_MODEL_FALLBACK
    ? process.env.GEMINI_MODEL_FALLBACK.split(',')
        .map((m) => m.trim())
        .filter(Boolean)
    : [];
  return Array.from(new Set([...GEMINI_MODEL_CHAIN, ...envFallback]));
}

export async function generateAnalysisWithResilience(
  params: GenerateAnalysisResilienceParams
): Promise<GenerateAnalysisResilienceResult> {
  const {
    generateFn,
    prompt,
    models,
    primaryMaxAttempts = 2,
    fallbackMaxAttempts = 1,
    baseDelayMs = 800,
    jitterMs = 250,
    temperature = 0.1,
    useGoogleSearch = true,
    sleepFn = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = params;

  const modelChain = resolveModelChain(models);
  let attemptsUsed = 0;
  let lastError: unknown;

  for (let modelIdx = 0; modelIdx < modelChain.length; modelIdx++) {
    const model = modelChain[modelIdx];
    const maxAttempts = modelIdx === 0 ? Math.max(1, primaryMaxAttempts) : Math.max(1, fallbackMaxAttempts);
    let allowTools = useGoogleSearch;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      attemptsUsed++;
      try {
        const response = await generateFn({
          model,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: allowTools
            ? { tools: [{ googleSearch: {} }], temperature }
            : { temperature },
        });

        const responseText = response?.text || '';
        if (!responseText.trim()) {
          throw new Error(`Empty response text from Gemini model ${model}`);
        }

        const rawParsed = safeParseAnalysisJson(responseText);
        if (isNotFoundErrorPayload(rawParsed)) {
          return {
            parsed: null,
            extractedSources: [],
            webSearchQueries: [],
            modelUsed: model,
            attemptsUsed,
            fallbackUsed: false,
            notFoundError: rawParsed.error,
          };
        }

        if (!hasCoreAnalysisSections(rawParsed)) {
          throw new Error(`Incomplete CompanyAnalysis JSON from Gemini model ${model}`);
        }

        const groundingChunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const webSearchQueries = response?.candidates?.[0]?.groundingMetadata?.webSearchQueries || [];
        const extractedSources: { title: string; uri: string }[] = [];
        if (Array.isArray(groundingChunks)) {
          for (const chunk of groundingChunks) {
            if (chunk?.web?.uri && chunk?.web?.title) {
              extractedSources.push({
                title: chunk.web.title,
                uri: chunk.web.uri,
              });
            }
          }
        }

        return {
          parsed: rawParsed,
          extractedSources,
          webSearchQueries: Array.isArray(webSearchQueries) ? webSearchQueries : [],
          modelUsed: model,
          attemptsUsed,
          fallbackUsed: false,
        };
      } catch (err) {
        lastError = err;

        // If a fallback model rejects googleSearch tool config with 400, retry once without tools
        if (allowTools && isToolUnsupportedError(err)) {
          allowTools = false;
          attemptsUsed++;
          try {
            const retryNoTools = await generateFn({
              model,
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              config: { temperature },
            });
            const retryText = retryNoTools?.text || '';
            if (!retryText.trim()) {
              throw new Error(`Empty response text from Gemini model ${model}`);
            }
            const rawParsed = safeParseAnalysisJson(retryText);
            if (isNotFoundErrorPayload(rawParsed)) {
              return {
                parsed: null,
                extractedSources: [],
                webSearchQueries: [],
                modelUsed: model,
                attemptsUsed,
                fallbackUsed: false,
                notFoundError: rawParsed.error,
              };
            }
            if (!hasCoreAnalysisSections(rawParsed)) {
              throw new Error(`Incomplete CompanyAnalysis JSON from Gemini model ${model}`);
            }
            return {
              parsed: rawParsed,
              extractedSources: [],
              webSearchQueries: [],
              modelUsed: model,
              attemptsUsed,
              fallbackUsed: false,
            };
          } catch (retryErr) {
            lastError = retryErr;
          }
        }

        const isTransient = isTransientGeminiError(lastError);
        const errName = String((lastError as any)?.name || '');
        const errMsg = String((lastError as any)?.message || '');
        const errMsgLower = errMsg.toLowerCase();
        const isParseFailure =
          lastError instanceof SyntaxError ||
          errName === 'JSONRepairError' ||
          errName.toLowerCase().includes('jsonrepair') ||
          errMsg.includes('JSON') ||
          errMsgLower.includes('unexpected character') ||
          errMsgLower.includes('colon expected') ||
          errMsgLower.includes('unexpected end') ||
          errMsg.includes('Empty response') ||
          errMsg.includes('Incomplete CompanyAnalysis');

        if (isTransient || isParseFailure) {
          const hasMoreInModel = attempt + 1 < maxAttempts;
          const hasMoreModels = modelIdx + 1 < modelChain.length;
          if (hasMoreInModel || hasMoreModels) {
            const jitter = jitterMs > 0 ? Math.floor(Math.random() * jitterMs) : 0;
            const delay = baseDelayMs > 0 ? baseDelayMs * Math.pow(2, attempt) + jitter : 0;
            if (delay > 0) {
              await sleepFn(delay);
            }
            continue;
          }
        }

        // Non-transient error (e.g. 401/403 invalid key, or non-tool 400): stop retrying immediately and let caller fall back
        return {
          parsed: null,
          extractedSources: [],
          webSearchQueries: [],
          modelUsed: null,
          attemptsUsed,
          fallbackUsed: true,
          lastError,
        };
      }
    }
  }

  return {
    parsed: null,
    extractedSources: [],
    webSearchQueries: [],
    modelUsed: null,
    attemptsUsed,
    fallbackUsed: true,
    lastError,
  };
}

export function parseNumericMarketCapCr(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'N/A' || trimmed === '—') return null;
    const clean = trimmed.replace(/,/g, '');
    const m = clean.match(/-?\d+(?:\.\d+)?/);
    if (!m) return null;
    const num = parseFloat(m[0]);
    if (!Number.isFinite(num) || num <= 0) return null;
    if (/lakh\s*cr/i.test(clean)) return num * 100000;
    return num;
  }
  return null;
}

export function deriveMarketCapCategory(
  researchReport: PythonResearchReport | null,
  auditedFundamentals: AuditedFundamentals | null
): CompanyAnalysis['marketCapCategory'] {
  const pyCat = researchReport?.profile?.market_cap_category;
  if (
    pyCat === 'Large Cap' ||
    pyCat === 'Mid Cap' ||
    pyCat === 'Small Cap' ||
    pyCat === 'Micro Cap'
  ) {
    return pyCat;
  }

  const mcapCr =
    parseNumericMarketCapCr(researchReport?.fundamentals?.market_cap_cr) ??
    parseNumericMarketCapCr(auditedFundamentals?.marketCap);

  if (mcapCr === null) return 'N/A';
  if (mcapCr < 500) return 'Micro Cap';
  if (mcapCr < 5000) return 'Small Cap';
  if (mcapCr < 20000) return 'Mid Cap';
  return 'Large Cap';
}

function splitSentences(text: string | null | undefined, maxCount: number = 3): string[] {
  if (!text || typeof text !== 'string') return [];
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean || clean === 'N/A') return [];
  return clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12)
    .slice(0, maxCount);
}

function truncateWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return `${words.slice(0, maxWords - 1).join(' ').replace(/[.,;:]+$/, '')}.`;
}

function computeSeriesYoY(
  nums: Array<number | null>,
  fallbackPct?: number | null
): string {
  if (typeof fallbackPct === 'number' && Number.isFinite(fallbackPct)) {
    return formatSignedPct(fallbackPct);
  }
  const len = nums.length;
  if (len >= 2) {
    const curr = nums[len - 1];
    const prev = nums[len - 2];
    if (curr !== null && prev !== null && prev !== 0) {
      return formatSignedPct(((curr - prev) / Math.abs(prev)) * 100);
    }
  }
  return 'N/A';
}

export function buildDetailedStatementFromReport(
  researchReport: PythonResearchReport | null
): CompanyAnalysis['section2']['detailedStatement'] | undefined {
  const fin = researchReport?.financial_statements;
  const series = Array.isArray(fin?.annual_series)
    ? fin!.annual_series!.filter((row) => row && typeof row === 'object' && row.year)
    : [];
  if (series.length < 2) return undefined;

  const recent = series.slice(-5);
  const periods = recent.map((r, i) => (r.year && r.year.trim()) || `Period ${i + 1}`);
  const len = periods.length;

  const revNums = recent.map((r) =>
    typeof r.sales_cr === 'number' && Number.isFinite(r.sales_cr) ? r.sales_cr : null
  );
  const ebitdaNums = recent.map((r) => {
    if (
      typeof r.sales_cr === 'number' &&
      Number.isFinite(r.sales_cr) &&
      typeof r.opm_percent === 'number' &&
      Number.isFinite(r.opm_percent)
    ) {
      return (r.sales_cr * r.opm_percent) / 100;
    }
    return null;
  });
  const patNums = recent.map((r) =>
    typeof r.net_profit_cr === 'number' && Number.isFinite(r.net_profit_cr) ? r.net_profit_cr : null
  );
  const epsNums = recent.map((r) =>
    typeof r.eps === 'number' && Number.isFinite(r.eps) ? r.eps : null
  );

  const latestOpm = recent[len - 1]?.opm_percent ?? fin?.opm_percent ?? null;
  const latestRev = revNums[len - 1];
  const latestPat = patNums[len - 1];
  const patMarginPct =
    latestRev !== null && latestRev !== 0 && latestPat !== null
      ? (latestPat / latestRev) * 100
      : null;

  const padLatestOnly = (val: number | null | undefined): string[] | undefined => {
    if (typeof val !== 'number' || !Number.isFinite(val)) return undefined;
    const arr = Array.from({ length: len }, () => 'N/A');
    arr[len - 1] = formatCr(val);
    return arr;
  };

  const cfoValues = padLatestOnly(fin?.cfo_latest_cr);
  const capexValues = padLatestOnly(fin?.capex_latest_cr);
  const fcffValues = padLatestOnly(fin?.free_cash_flow_cr);

  const cfoConv =
    typeof fin?.cfo_latest_cr === 'number' &&
    typeof fin?.pat_latest_cr === 'number' &&
    fin.pat_latest_cr > 0
      ? `${((fin.cfo_latest_cr / fin.pat_latest_cr) * 100).toFixed(0)}% Cash Conv.`
      : undefined;
  const fcfMargin =
    typeof fin?.free_cash_flow_cr === 'number' &&
    typeof fin?.revenue_latest_cr === 'number' &&
    fin.revenue_latest_cr > 0
      ? `${((fin.free_cash_flow_cr / fin.revenue_latest_cr) * 100).toFixed(1)}% FCF Margin`
      : undefined;

  return {
    periods,
    revenue: {
      line: 'Gross Revenue from Operations',
      values: revNums.map((v) => formatCr(v)),
      yoyGrowth: computeSeriesYoY(revNums, fin?.revenue_growth_yoy_percent),
      pctOfRev: '100.0%',
    },
    ebitda: {
      line: 'Operating EBITDA',
      values: ebitdaNums.map((v) => formatCr(v)),
      margin: formatPct(latestOpm),
      yoyGrowth: computeSeriesYoY(ebitdaNums),
    },
    pat: {
      line: 'Net Profit (PAT)',
      values: patNums.map((v) => formatCr(v)),
      margin: formatPct(patMarginPct),
      yoyGrowth: computeSeriesYoY(patNums, fin?.pat_growth_yoy_percent),
    },
    eps: {
      line: 'Diluted EPS',
      values: epsNums.map((v) => (v !== null ? `₹${v.toFixed(2)}` : 'N/A')),
      yoyGrowth: computeSeriesYoY(epsNums),
    },
    ...(cfoValues
      ? {
          cfo: {
            line: 'Cash Flow from Operations (CFO)',
            values: cfoValues,
            ...(cfoConv ? { cashConversionRate: cfoConv } : {}),
          },
        }
      : {}),
    ...(capexValues
      ? {
          capex: {
            line: 'Capital Expenditure (Capex)',
            values: capexValues,
          },
        }
      : {}),
    ...(fcffValues
      ? {
          fcff: {
            line: 'Free Cash Flow to Firm (FCFF)',
            values: fcffValues,
            ...(fcfMargin ? { margin: fcfMargin } : {}),
          },
        }
      : {}),
  };
}

export function attachMarketSnapshotFields(
  target: CompanyAnalysis,
  auditedStats: AuditedMarketStats | null,
  researchReport: PythonResearchReport | null
): void {
  const low = auditedStats?.fiftyTwoWeekLow ?? researchReport?.market_data?.fifty_two_week_low;
  const high = auditedStats?.fiftyTwoWeekHigh ?? researchReport?.market_data?.fifty_two_week_high;
  const chg = auditedStats?.changePercent ?? researchReport?.market_data?.change_percent;

  if (typeof low === 'number' && Number.isFinite(low) && low > 0) {
    target.fiftyTwoWeekLow = low;
  }
  if (typeof high === 'number' && Number.isFinite(high) && high > 0) {
    target.fiftyTwoWeekHigh = high;
  }
  if (typeof chg === 'number' && Number.isFinite(chg)) {
    target.dayChangePercent = chg;
  }
}

export interface SynthesizeFallbackInput {
  companyQuery: string;
  companyOfficialName: string;
  resolvedSymbol: string;
  preferredYahooTicker: string;
  researchReport: PythonResearchReport | null;
  auditedStats: AuditedMarketStats | null;
  auditedFundamentals: AuditedFundamentals | null;
}

export function synthesizeFallbackCompanyAnalysis(
  input: SynthesizeFallbackInput
): CompanyAnalysis {
  const {
    companyOfficialName,
    resolvedSymbol,
    preferredYahooTicker,
    researchReport,
    auditedStats,
    auditedFundamentals,
  } = input;

  const pyProfile = researchReport?.profile;
  const pyMarket = researchReport?.market_data;
  const pyFund = researchReport?.fundamentals;
  const pyFin = researchReport?.financial_statements;
  const pyVal = researchReport?.valuation_assessment;
  const pyFilings = researchReport?.filings_and_actions;
  const pyTech = researchReport?.technicals;
  const pyNews = researchReport?.news_and_catalysts || [];
  const pySynth = researchReport?.executive_synthesis;

  const exchangeRaw = pyProfile?.exchange;
  const exchange: CompanyAnalysis['exchange'] =
    exchangeRaw === 'NSE' || exchangeRaw === 'BSE' || exchangeRaw === 'NSE/BSE'
      ? exchangeRaw
      : auditedStats?.exchange ||
        (preferredYahooTicker.endsWith('.BO') ? 'BSE' : 'NSE/BSE');

  const sector = firstValid(sanitizeScrapedText(pyProfile?.sector), 'Indian Listed Equities');
  const industry = firstValid(sanitizeScrapedText(pyProfile?.industry), 'Listed Operations');
  const marketCapCategory = deriveMarketCapCategory(researchReport, auditedFundamentals);

  const pyPrice = pyMarket?.current_price;
  const validAuditedPrice =
    auditedStats &&
    typeof auditedStats.price === 'number' &&
    Number.isFinite(auditedStats.price) &&
    auditedStats.price > 0
      ? auditedStats.price
      : null;
  const validPyPrice =
    typeof pyPrice === 'number' && Number.isFinite(pyPrice) && pyPrice > 0 ? pyPrice : null;

  const currentPriceApprox =
    validAuditedPrice !== null && auditedStats
      ? `₹${validAuditedPrice.toFixed(2)} (${auditedStats.exchange} Live)`
      : validPyPrice !== null
      ? `₹${validPyPrice.toFixed(2)} (${exchange} Live)`
      : firstValid(sanitizeScrapedText(auditedFundamentals?.currentPrice));

  const pyLow = pyMarket?.fifty_two_week_low;
  const pyHigh = pyMarket?.fifty_two_week_high;
  const fiftyTwoWeekRange =
    auditedStats &&
    typeof auditedStats.fiftyTwoWeekLow === 'number' &&
    typeof auditedStats.fiftyTwoWeekHigh === 'number' &&
    auditedStats.fiftyTwoWeekLow > 0 &&
    auditedStats.fiftyTwoWeekHigh > 0
      ? `₹${auditedStats.fiftyTwoWeekLow.toFixed(2)} - ₹${auditedStats.fiftyTwoWeekHigh.toFixed(2)}`
      : typeof pyLow === 'number' &&
        typeof pyHigh === 'number' &&
        Number.isFinite(pyLow) &&
        Number.isFinite(pyHigh) &&
        pyLow > 0 &&
        pyHigh > 0
      ? `₹${pyLow.toFixed(2)} - ₹${pyHigh.toFixed(2)}`
      : firstValid(sanitizeScrapedText(auditedFundamentals?.highLow));

  const livePriceNum =
    validAuditedPrice ??
    validPyPrice ??
    (auditedFundamentals?.currentPrice
      ? parseFloat(auditedFundamentals.currentPrice.replace(/[^0-9.-]/g, ''))
      : NaN);
  const bookValNum =
    pyFund?.book_value_rs ??
    (auditedFundamentals?.bookValue
      ? parseFloat(auditedFundamentals.bookValue.replace(/[^0-9.-]/g, ''))
      : NaN);
  const computedPbRatio =
    typeof pyFund?.pb_ratio === 'number' &&
    Number.isFinite(pyFund.pb_ratio) &&
    pyFund.pb_ratio > 0
      ? pyFund.pb_ratio.toFixed(2)
      : Number.isFinite(livePriceNum) &&
        livePriceNum > 0 &&
        Number.isFinite(bookValNum) &&
        bookValNum > 0
      ? (livePriceNum / bookValNum).toFixed(2)
      : undefined;

  const validMarketCapCr =
    typeof pyFund?.market_cap_cr === 'number' &&
    Number.isFinite(pyFund.market_cap_cr) &&
    pyFund.market_cap_cr > 0
      ? pyFund.market_cap_cr
      : null;
  const liveMarketCap = firstValid(
    formatCr(validMarketCapCr),
    parseNumericMarketCapCr(auditedFundamentals?.marketCap) !== null
      ? sanitizeScrapedText(auditedFundamentals?.marketCap)
      : undefined
  );
  const liveRevenue = firstValid(
    formatCr(pyFin?.revenue_latest_cr),
    auditedFundamentals?.salesLatest
  );
  const liveRevGrowth = firstValid(
    formatSignedPct(pyFin?.revenue_growth_yoy_percent),
    auditedFundamentals?.salesGrowth
  );
  const liveOpm = firstValid(formatPct(pyFin?.opm_percent), auditedFundamentals?.opm);
  const livePat = firstValid(
    formatCr(pyFin?.pat_latest_cr),
    auditedFundamentals?.netProfitLatest
  );
  const livePatGrowth = firstValid(formatSignedPct(pyFin?.pat_growth_yoy_percent));
  const livePe = firstValid(formatRatio(pyFund?.pe_ratio), auditedFundamentals?.peRatio);
  const livePb = firstValid(computedPbRatio);
  const liveEvEbitda = firstValid(formatRatio(pyVal?.ev_ebitda));
  const liveRoce = firstValid(formatPct(pyFund?.roce_percent), auditedFundamentals?.roce);
  const liveRoe = firstValid(formatPct(pyFund?.roe_percent), auditedFundamentals?.roe);
  const liveDebtToEquity = firstValid(
    formatRatio(pyFund?.debt_to_equity),
    auditedFundamentals?.debtToEquity
  );
  const liveBorrowings = firstValid(
    formatCr(pyFund?.borrowings_cr),
    auditedFundamentals?.borrowings
  );
  const liveNetWorth = firstValid(
    formatCr(pyFund?.net_worth_cr),
    auditedFundamentals?.netWorth
  );
  const liveDivYield = firstValid(
    formatPct(pyFund?.dividend_yield_percent),
    auditedFundamentals?.dividendYield
  );
  const liveCfo = formatCr(pyFin?.cfo_latest_cr);
  const liveCapex = formatCr(pyFin?.capex_latest_cr);
  const liveFcf = formatCr(pyFin?.free_cash_flow_cr);

  // Section 1
  const descriptionRaw = firstValid(
    sanitizeScrapedText(pyProfile?.description),
    sanitizeScrapedText(auditedFundamentals?.aboutText)
  );
  const descriptionSentences =
    descriptionRaw !== 'N/A' ? splitSentences(descriptionRaw, 3) : [];
  const thesisClean = sanitizeScrapedText(pySynth?.investment_thesis);
  const thesisSentences =
    thesisClean && thesisClean !== 'N/A' ? splitSentences(thesisClean, 2) : [];

  const whatDoesCompanyDo = [
    ...descriptionSentences,
    ...thesisSentences.filter((s) => !descriptionSentences.includes(s)),
  ].slice(0, 4);

  if (whatDoesCompanyDo.length === 0) {
    whatDoesCompanyDo.push(
      `${companyOfficialName} (${resolvedSymbol}) is listed on ${exchange} operating within ${industry}.`
    );
    if (liveMarketCap !== 'N/A' || currentPriceApprox !== 'N/A') {
      whatDoesCompanyDo.push(
        `Current market snapshot reflects price ${currentPriceApprox} and market capitalization of ${liveMarketCap}.`
      );
    }
  }

  const sectorsList = Array.from(
    new Set(
      [sector, industry].filter(
        (v) => v && v !== 'N/A' && v !== 'Indian Listed Equities' && v !== 'Listed Operations'
      )
    )
  );
  const effectiveSectorsList =
    sectorsList.length > 0 ? sectorsList : ['Core Listed Operations'];

  const revenueSources = [
    industry !== 'N/A' && industry !== 'Listed Operations'
      ? `Primary operating revenue from ${industry}`
      : `Core consolidated operations of ${companyOfficialName}`,
  ];
  if (liveRevenue !== 'N/A') {
    revenueSources.push(`Latest reported consolidated sales: ${liveRevenue}`);
  }

  const revenueMix: CompanyAnalysis['section1']['revenueMix'] = [
    {
      segment:
        industry !== 'N/A' && industry !== 'Listed Operations'
          ? industry
          : 'Core Consolidated Operations',
      percentage: 100,
      ...(liveRevenue !== 'N/A' ? { value: liveRevenue } : {}),
      description: 'Consolidated reported revenue from audited public filings.',
    },
  ];

  const marketShare: string[] = [];
  if (liveMarketCap !== 'N/A') {
    marketShare.push(
      `Market capitalization of ${liveMarketCap} (${marketCapCategory !== 'N/A' ? marketCapCategory : exchange + ' Listed'}).`
    );
  }
  if (pyVal?.peers && pyVal.peers.length > 0) {
    marketShare.push(
      `Benchmarked against ${pyVal.peers.length} direct listed sector peers on Screener/exchange disclosures.`
    );
  }

  // Section 2 bullets
  const financialHealthBullets: string[] = [];
  if (liveRevenue !== 'N/A' || livePat !== 'N/A') {
    financialHealthBullets.push(
      `Top-line revenue stands at ${liveRevenue} (YoY: ${liveRevGrowth}) with PAT of ${livePat} (YoY: ${livePatGrowth}).`
    );
  }
  if (liveOpm !== 'N/A' || liveRoce !== 'N/A' || liveRoe !== 'N/A') {
    financialHealthBullets.push(
      `Operating margin (OPM) is ${liveOpm} with capital efficiency at ROCE ${liveRoce} and ROE ${liveRoe}.`
    );
  }
  if (liveCfo !== 'N/A' || liveFcf !== 'N/A') {
    financialHealthBullets.push(
      `Cash generation shows CFO of ${liveCfo} and Free Cash Flow of ${liveFcf}.`
    );
  }
  const sanitizedValSummary = sanitizeScrapedText(pyVal?.summary);
  if (sanitizedValSummary && sanitizedValSummary !== 'N/A') {
    financialHealthBullets.push(sanitizedValSummary);
  }
  if (financialHealthBullets.length === 0) {
    financialHealthBullets.push(
      `Valuation metrics show P/E of ${livePe}, P/B of ${livePb}, and Debt/Equity of ${liveDebtToEquity}.`
    );
  }

  const balanceSheetStrength: string[] = [];
  if (liveDebtToEquity !== 'N/A' || liveBorrowings !== 'N/A') {
    balanceSheetStrength.push(
      `Leverage profile reflects Debt-to-Equity of ${liveDebtToEquity} on total borrowings of ${liveBorrowings}.`
    );
  }
  if (liveNetWorth !== 'N/A') {
    balanceSheetStrength.push(`Reported shareholder net worth stands at ${liveNetWorth}.`);
  }
  if (typeof pyFund?.book_value_rs === 'number' && Number.isFinite(pyFund.book_value_rs)) {
    balanceSheetStrength.push(
      `Book value per share is ₹${pyFund.book_value_rs.toFixed(2)} (P/B: ${livePb}).`
    );
  } else if (auditedFundamentals?.bookValue) {
    const cleanBookVal = firstValid(sanitizeScrapedText(auditedFundamentals.bookValue));
    if (cleanBookVal !== 'N/A') {
      balanceSheetStrength.push(
        `Book value per share is ${cleanBookVal} (P/B: ${livePb}).`
      );
    }
  }
  if (pyFilings?.shareholding?.promoter_percent !== undefined && pyFilings.shareholding.promoter_percent !== null) {
    balanceSheetStrength.push(
      `Promoter holding stands at ${formatPct(pyFilings.shareholding.promoter_percent)} with ${formatPct(pyFilings.shareholding.pledged_percent)} pledged.`
    );
  }
  if (balanceSheetStrength.length === 0) {
    balanceSheetStrength.push(
      `Balance sheet figures are sourced from live exchange and Screener disclosures where published.`
    );
  }

  const quarterlyHighlights: string[] = [];
  if (pyFin?.annual_series && pyFin.annual_series.length > 0) {
    const recentSeries = pyFin.annual_series.slice(-2);
    for (const row of recentSeries) {
      if (row.year) {
        quarterlyHighlights.push(
          `${row.year}: Sales ${formatCr(row.sales_cr)}, OPM ${formatPct(row.opm_percent)}, PAT ${formatCr(row.net_profit_cr)}.`
        );
      }
    }
  }
  if (fiftyTwoWeekRange !== 'N/A') {
    quarterlyHighlights.push(`52-week trading range stands at ${fiftyTwoWeekRange}.`);
  }
  if (pyTech?.momentum_trend) {
    const r1y = formatSignedPct(pyMarket?.return_1y_percent);
    quarterlyHighlights.push(
      `Technical momentum is ${pyTech.momentum_trend}${r1y !== 'N/A' ? ` (1Y return: ${r1y})` : ''}.`
    );
  }
  if (pyFilings?.recent_actions && pyFilings.recent_actions.length > 0) {
    for (const act of pyFilings.recent_actions.slice(0, 2)) {
      const actType = sanitizeScrapedText(act.action_type) || 'Corporate Action';
      const actDesc = sanitizeScrapedText(act.description);
      if (actDesc || act.action_type) {
        quarterlyHighlights.push(
          `${actType}${act.date ? ` (${act.date})` : ''}: ${actDesc}`.trim()
        );
      }
    }
  }
  if (quarterlyHighlights.length === 0) {
    quarterlyHighlights.push(
      `Latest market price ${currentPriceApprox}; monitor quarterly exchange filings for sequential updates.`
    );
  }

  // Section 3
  const sanitizedOutlook = sanitizeScrapedText(pySynth?.outlook);
  const managementVision =
    sanitizedOutlook && sanitizedOutlook !== 'N/A'
      ? [sanitizedOutlook]
      : [
          `${companyOfficialName} focuses on core operational execution across ${industry} on ${exchange}.`,
        ];

  const growthGuidance: string[] = [];
  if (liveRevGrowth !== 'N/A' || livePatGrowth !== 'N/A') {
    growthGuidance.push(
      `Recent top-line growth is ${liveRevGrowth} YoY with PAT trajectory at ${livePatGrowth} YoY.`
    );
  }
  if (
    typeof pyVal?.analyst_target_mean === 'number' &&
    Number.isFinite(pyVal.analyst_target_mean) &&
    pyVal.analyst_target_mean > 0
  ) {
    growthGuidance.push(
      `Consensus analyst mean target is ₹${pyVal.analyst_target_mean.toFixed(2)}${
        pyVal.analyst_count ? ` across ${pyVal.analyst_count} analysts` : ''
      }.`
    );
  }
  if (growthGuidance.length === 0) {
    growthGuidance.push(
      'Forward guidance is tracked through quarterly exchange filings and management commentary.'
    );
  }

  const capexAndExpansionPlans: string[] = [];
  if (liveCapex !== 'N/A' || liveFcf !== 'N/A') {
    capexAndExpansionPlans.push(
      `Latest reported Capex stands at ${liveCapex} with Free Cash Flow of ${liveFcf}.`
    );
  }
  if (pyFilings?.recent_actions && pyFilings.recent_actions.length > 0) {
    const firstAct = pyFilings.recent_actions[0];
    const firstDesc = sanitizeScrapedText(firstAct?.description);
    if (firstDesc && firstDesc !== 'N/A') {
      capexAndExpansionPlans.push(
        `Recent corporate disclosure (${sanitizeScrapedText(firstAct.action_type) || 'Filing'}): ${firstDesc}`
      );
    }
  }
  if (capexAndExpansionPlans.length === 0) {
    capexAndExpansionPlans.push(
      'Capital allocation updates are governed by annual board and exchange capex disclosures.'
    );
  }

  const sanitizedNewsLines = pyNews
    .slice(0, 2)
    .map((n) => {
      const title = sanitizeScrapedText(n.title) || 'Market Catalyst';
      const source = sanitizeScrapedText(n.source);
      return `${title}${source ? ` (${source})` : ''}`;
    })
    .filter((line) => line && line !== 'N/A');

  const strategicPivots =
    sanitizedNewsLines.length > 0
      ? sanitizedNewsLines
      : [`Ongoing operational execution and margin management within ${industry}.`];

  // Section 4: Strengths
  const sanitizedStrengths = (pySynth?.strengths || [])
    .map((s) => sanitizeScrapedText(s))
    .filter((s) => s && s !== 'N/A');
  const strengths: CompanyAnalysis['section4']['strengths'] = [];
  if (sanitizedStrengths.length > 0) {
    sanitizedStrengths.slice(0, 4).forEach((s, idx) => {
      strengths.push({
        title: `Verified Fundamental Strength ${idx + 1}`,
        bulletPoints: [s],
        moatType: idx === 0 ? 'Scale' : idx === 1 ? 'Cost Advantage' : 'Brand',
      });
    });
  }
  if (strengths.length === 0) {
    if (typeof pyFund?.roce_percent === 'number' && pyFund.roce_percent >= 12) {
      strengths.push({
        title: 'Capital Efficiency',
        bulletPoints: [`ROCE of ${liveRoce} and ROE of ${liveRoe} demonstrate healthy return on deployed capital.`],
        moatType: 'Scale',
      });
    }
    if (
      typeof pyFund?.debt_to_equity === 'number' &&
      pyFund.debt_to_equity <= 0.5
    ) {
      strengths.push({
        title: 'Conservative Balance Sheet',
        bulletPoints: [`Low leverage with Debt-to-Equity at ${liveDebtToEquity} and borrowings of ${liveBorrowings}.`],
        moatType: 'Cost Advantage',
      });
    }
    if (strengths.length === 0) {
      strengths.push({
        title: 'Public Exchange Listing & Operating Base',
        bulletPoints: [
          `Established ${exchange}-listed operations in ${industry} with reported revenue of ${liveRevenue}.`,
        ],
        moatType: 'Distribution',
      });
    }
  }

  // Section 5: Weaknesses
  const sanitizedRisks = (pySynth?.key_risks || [])
    .map((r) => sanitizeScrapedText(r))
    .filter((r) => r && r !== 'N/A');
  const weaknesses: CompanyAnalysis['section5']['weaknesses'] = [];
  if (sanitizedRisks.length > 0) {
    sanitizedRisks.slice(0, 4).forEach((r, idx) => {
      weaknesses.push({
        title: `Key Fundamental Risk ${idx + 1}`,
        bulletPoints: [r],
        riskCategory: idx === 0 ? 'Margin Pressure' : idx === 1 ? 'Competition' : 'Cyclicality',
      });
    });
  }
  if (weaknesses.length === 0) {
    weaknesses.push({
      title: 'Sector & Margin Sensitivity',
      bulletPoints: [
        `Earnings and operating margins (${liveOpm}) remain sensitive to input costs and industry demand cycles.`,
      ],
      riskCategory: 'Margin Pressure',
    });
    weaknesses.push({
      title: 'Valuation & Liquidity Fluctuations',
      bulletPoints: [
        `Trading multiples (P/E: ${livePe}) and market price (${currentPriceApprox}) fluctuate with broader equity sentiment.`,
      ],
      riskCategory: 'Cyclicality',
    });
  }

  // Section 6: Peers
  const directPeersNSEBSE: CompanyAnalysis['section6']['directPeersNSEBSE'] =
    pyVal?.peers && pyVal.peers.length > 0
      ? pyVal.peers.slice(0, 5).map((p) => {
          const name = sanitizeScrapedText(p.peer_name) || 'Listed Peer';
          const tickerGuess = sanitizeTickerSymbol(name.split(/\s+/)[0], 'PEER');
          const peerMcap =
            typeof p.market_cap_cr === 'number' && Number.isFinite(p.market_cap_cr) && p.market_cap_cr > 0
              ? formatCr(p.market_cap_cr)
              : 'N/A';
          const peerCmp =
            typeof p.cmp === 'number' && Number.isFinite(p.cmp) && p.cmp > 0
              ? `₹${p.cmp}`
              : 'N/A';
          return {
            peerName: name,
            peerTicker: tickerGuess,
            marketPosition: `MCap: ${peerMcap} | CMP: ${peerCmp}`,
            keyDifference: `P/E: ${p.pe ?? 'N/A'} | ROCE: ${formatPct(p.roce_percent)}`,
          };
        })
      : [];

  const sanitizedVerdict = sanitizeScrapedText(pyVal?.verdict);
  const rivalryDynamics = [
    directPeersNSEBSE.length > 0
      ? `Competes with ${directPeersNSEBSE.length} benchmarked listed peers across ${industry}.`
      : `Operates in ${industry} where competitive positioning depends on scale and execution.`,
  ];
  const pricingPowerAndMoatAssessment = [
    liveOpm !== 'N/A'
      ? `Operating margin stands at ${liveOpm}${
          sanitizedVerdict && sanitizedVerdict !== 'N/A'
            ? ` with valuation status assessed as ${sanitizedVerdict}`
            : ''
        }.`
      : `Pricing power and margin trajectory are monitored via quarterly financial disclosures.`,
  ];

  // Section 7: Sector Correlation (<60 words)
  const sanitizedMomentum = sanitizeScrapedText(pyTech?.momentum_trend);
  const rawSectorCorrelation = `${companyOfficialName} operates in ${sector} (${industry}) on ${exchange}. Current valuation is ${
    sanitizedVerdict && sanitizedVerdict !== 'N/A' ? sanitizedVerdict : 'tracked via public multiples'
  } (P/E: ${livePe}, ROCE: ${liveRoce})${
    sanitizedMomentum && sanitizedMomentum !== 'N/A' ? ` with ${sanitizedMomentum} price momentum` : ''
  }${fiftyTwoWeekRange !== 'N/A' ? ` across a 52-week range of ${fiftyTwoWeekRange}` : ''}.`;

  const macroHeadwinds =
    sanitizedRisks.length > 0
      ? sanitizedRisks.slice(0, 3)
      : ['Input cost volatility and cyclical demand moderation in domestic markets.'];
  const macroTailwinds =
    sanitizedStrengths.length > 0
      ? sanitizedStrengths.slice(0, 3)
      : [`Long-term formalization and domestic demand expansion within ${industry}.`];

  // Section 8: Real-world case (<100 words)
  const narrativeSeed =
    descriptionSentences[0] ||
    `${companyOfficialName} (${resolvedSymbol}) participates in India's ${industry} value chain under ${sector}.`;
  const rawCaseNarrative = `${narrativeSeed} Investors and industry participants track its operational scale through reported sales of ${liveRevenue} and ${exchange} market disclosures.`;

  const relatableTouchpoints: CompanyAnalysis['section8']['relatableTouchpoints'] = [
    {
      actionOrProduct: industry !== 'N/A' && industry !== 'Listed Operations' ? industry : 'Core Operations',
      brandOrDivision: companyOfficialName,
      dailyLifeContext:
        descriptionSentences[0] ||
        `${companyOfficialName} delivers products and services within ${sector} across Indian markets.`,
    },
  ];

  // Sources
  const sources: { title: string; uri: string }[] = [];
  const seenUris = new Set<string>();
  const pushSource = (title: string, uri: string | null | undefined) => {
    if (!uri || typeof uri !== 'string' || !uri.startsWith('http')) return;
    if (seenUris.has(uri)) return;
    seenUris.add(uri);
    sources.push({ title, uri });
  };

  for (const n of pyNews) {
    pushSource(n.title || n.source || 'Market News', n.url);
  }
  pushSource(`${companyOfficialName} Official Website`, pyProfile?.website);
  if (auditedFundamentals?.slug) {
    pushSource(
      `Screener.in — ${companyOfficialName}`,
      `https://www.screener.in${auditedFundamentals.slug}`
    );
  }
  if (auditedStats && preferredYahooTicker) {
    pushSource(
      `Yahoo Finance — ${preferredYahooTicker}`,
      `https://finance.yahoo.com/quote/${encodeURIComponent(preferredYahooTicker)}`
    );
  }

  const candidate: CompanyAnalysis = {
    companyName: companyOfficialName,
    tickerSymbol: resolvedSymbol,
    exchange,
    sector,
    industry,
    marketCapCategory,
    currentPriceApprox,
    currency: 'INR',
    lastUpdated: new Date().toLocaleString('en-US', { month: 'short', year: 'numeric' }),
    searchGroundedDate: new Date().toISOString(),
    section1: {
      title: '1. Executive Overview & Business Anatomy',
      whatDoesCompanyDo,
      numberOfSectorsOperated: effectiveSectorsList.length,
      sectorsList: effectiveSectorsList,
      revenueSources,
      revenueMix,
      customerMix: [],
      geographyMix: [],
      marketShare,
    },
    section2: {
      title: '2. Financial Performance & Health Overview',
      keyMetrics: {
        revenueLatest: liveRevenue,
        revenueGrowthYoY: liveRevGrowth,
        ebitdaMargin: liveOpm,
        netProfitPAT: livePat,
        patGrowthYoY: livePatGrowth,
        roce: liveRoce,
        roe: liveRoe,
        debtToEquity: liveDebtToEquity,
        peRatio: livePe,
        pbRatio: livePb,
        evEbitda: liveEvEbitda,
        dividendYield: liveDivYield,
      },
      financialHealthBullets,
      balanceSheetStrength,
      quarterlyHighlights,
    },
    section3: {
      title: '3. Management Discussion & Future Outlook',
      managementVision,
      growthGuidance,
      capexAndExpansionPlans,
      strategicPivots,
    },
    section4: {
      title: '4. Top Strengths & Competitive Moats',
      strengths,
    },
    section5: {
      title: '5. Key Weaknesses, Headwinds & Risk Factors',
      weaknesses,
    },
    section6: {
      title: '6. Competitive Rivalry & Peer Benchmarking',
      directPeersNSEBSE,
      rivalryDynamics,
      pricingPowerAndMoatAssessment,
    },
    section7: {
      title: '7. Sector Correlation, External Dependencies & Macro Climate',
      sectorCorrelationAndExternalDependencies: truncateWords(rawSectorCorrelation, 55),
      macroHeadwinds,
      macroTailwinds,
    },
    section8: {
      title: '8. Real-World Consumer Touchpoints',
      realWorldCaseNarrative: truncateWords(rawCaseNarrative, 90),
      relatableTouchpoints,
    },
    sources: sources.slice(0, 12),
    searchQueriesUsed: [],
  };

  const normalized = normalizeCompanyAnalysis(candidate, {
    tickerSymbol: resolvedSymbol,
    companyName: companyOfficialName,
    currentPriceApprox,
  });

  // Preserve exact ground-truth fields after normalization
  normalized.marketCapCategory = marketCapCategory;
  normalized.exchange = exchange;
  normalized.sector = sector;
  normalized.industry = industry;
  normalized.currentPriceApprox = currentPriceApprox;
  normalized.section2.keyMetrics = {
    revenueLatest: liveRevenue,
    revenueGrowthYoY: liveRevGrowth,
    ebitdaMargin: liveOpm,
    netProfitPAT: livePat,
    patGrowthYoY: livePatGrowth,
    roce: liveRoce,
    roe: liveRoe,
    debtToEquity: liveDebtToEquity,
    peRatio: livePe,
    pbRatio: livePb,
    evEbitda: liveEvEbitda,
    dividendYield: liveDivYield,
  };
  normalized.sources = sources.slice(0, 12);

  if (!normalized.section2.detailedStatement) {
    const builtStatement = buildDetailedStatementFromReport(researchReport);
    if (builtStatement) {
      normalized.section2.detailedStatement = builtStatement;
    }
  }
  attachMarketSnapshotFields(normalized, auditedStats, researchReport);

  return normalized;
}
