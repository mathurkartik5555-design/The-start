import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import path from 'path';
import { jsonrepair } from 'jsonrepair';
import { resolveEquityTopic, ResolvedEquityTopic } from '@/lib/sentiment-mapper';
import { resolveEquityFromCatalog } from '@/lib/equity-catalog';

export type PlatformKey = 'reddit' | 'x' | 'youtube' | 'hackernews' | 'polymarket' | 'web';

export interface SentimentItem {
  id: string;
  title: string;
  source: PlatformKey;
  url: string;
  publishedAt: string;
  summary: string;
  sentiment: 'Bullish' | 'Bearish' | 'Neutral';
  score: number; // 0-100
  engagement?: {
    upvotes?: number;
    comments?: number;
    likes?: number;
    retweets?: number;
    views?: number;
    probability?: number;
    volumeUsd?: number;
  };
  relevanceScore?: number;
}

export interface PlatformSentiment {
  status: 'ok' | 'no-results' | 'partial' | 'skipped-unconfigured' | 'unreachable';
  sentiment: 'Bullish' | 'Bearish' | 'Neutral';
  score: number;
  count: number;
  items: SentimentItem[];
}

export interface NarrativeCluster {
  title: string;
  summary: string;
  sentiment?: 'Bullish' | 'Bearish' | 'Neutral';
  sources: string[];
  engagementTotal: number;
}

export interface SentimentApiResponse {
  success: boolean;
  ticker: string;
  companyName: string;
  topic: string;
  generatedAt: string;
  overallScore: number;
  netSentiment: 'Bullish' | 'Bearish' | 'Neutral';
  signalCount: number;
  sources: Record<PlatformKey, PlatformSentiment>;
  clusters: NarrativeCluster[];
  items: SentimentItem[];
  isFallback?: boolean;
}

interface PythonExecutionResult {
  success: boolean;
  rawJson: any | null;
  stderr: string;
  timedOut: boolean;
  error?: string;
}

const ORDERED_PLATFORMS: PlatformKey[] = [
  'reddit',
  'x',
  'youtube',
  'hackernews',
  'polymarket',
  'web',
];

const PLATFORM_LABELS: Record<PlatformKey, string> = {
  reddit: 'Reddit',
  x: 'X (Twitter)',
  youtube: 'YouTube',
  hackernews: 'Hacker News',
  polymarket: 'Polymarket',
  web: 'Financial Press',
};

/**
 * Spawns the python last30days script in --quick mode with --emit=json
 */
function runPythonSkill(topic: string, timeoutMs: number = 14000): Promise<PythonExecutionResult> {
  return new Promise((resolve) => {
    const pythonCmd = process.env.PYTHON_PATH || (process.platform === 'win32' ? 'python' : 'python3');
    const scriptPath = path.resolve(process.cwd(), 'backend/services/last30days/scripts/last30days.py');
    const args = [scriptPath, topic, '--emit=json', '--quick', '--save-dir', ''];

    let stdoutBuffer = '';
    let stderrBuffer = '';
    let timedOut = false;
    let isResolved = false;

    const safeResolve = (res: PythonExecutionResult) => {
      if (!isResolved) {
        isResolved = true;
        resolve(res);
      }
    };

    let proc: any;
    try {
      proc = spawn(pythonCmd, args, {
        cwd: process.cwd(),
        env: { ...process.env },
      });
    } catch (err: any) {
      return safeResolve({
        success: false,
        rawJson: null,
        stderr: err?.message || 'Failed to spawn Python process',
        timedOut: false,
        error: String(err),
      });
    }

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        proc.kill('SIGTERM');
        setTimeout(() => {
          try {
            proc.kill('SIGKILL');
          } catch {}
        }, 1200);
      } catch {}
      safeResolve({
        success: false,
        rawJson: null,
        stderr: stderrBuffer,
        timedOut: true,
        error: `Python execution timed out after ${timeoutMs}ms`,
      });
    }, timeoutMs);

    proc.stdout.on('data', (data: Buffer | string) => {
      stdoutBuffer += data.toString();
    });

    proc.stderr.on('data', (data: Buffer | string) => {
      stderrBuffer += data.toString();
    });

    proc.on('error', (err: Error) => {
      clearTimeout(timer);
      safeResolve({
        success: false,
        rawJson: null,
        stderr: stderrBuffer,
        timedOut: false,
        error: err.message,
      });
    });

    proc.on('close', (code: number) => {
      clearTimeout(timer);
      if (timedOut) return;

      const rawJson = parsePythonJson(stdoutBuffer);
      safeResolve({
        success: code === 0 && rawJson !== null,
        rawJson,
        stderr: stderrBuffer,
        timedOut: false,
        error: code !== 0 ? `Process exited with code ${code}` : undefined,
      });
    });
  });
}

function parsePythonJson(stdout: string): any | null {
  if (!stdout) return null;
  const firstBrace = stdout.indexOf('{');
  const lastBrace = stdout.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }
  const candidate = stdout.substring(firstBrace, lastBrace + 1);
  try {
    return JSON.parse(candidate);
  } catch {
    try {
      const repaired = jsonrepair(candidate);
      return JSON.parse(repaired);
    } catch {
      return null;
    }
  }
}

function normalizePlatformKey(rawSource: string): PlatformKey {
  const s = (rawSource || '').toLowerCase();
  if (s.includes('reddit')) return 'reddit';
  if (s.includes('x') || s.includes('twitter') || s.includes('bird')) return 'x';
  if (s.includes('youtube') || s.includes('yt')) return 'youtube';
  if (s.includes('hackernews') || s.includes('hn') || s.includes('algolia')) return 'hackernews';
  if (s.includes('polymarket') || s.includes('gamma')) return 'polymarket';
  return 'web';
}

function assessSentiment(text: string): { sentiment: 'Bullish' | 'Bearish' | 'Neutral'; score: number } {
  const lower = text.toLowerCase();
  const bullishWords = [
    'rally', 'surge', 'buy', 'bullish', 'profit', 'beat', 'growth', 'expansion',
    'outperformance', 'record', 'high', 'dividend', 'order', 'win', 'strong',
    'breakout', 'upside', 'upgrade', 'jump', 'gain', 'all-time high', 'accumulate',
  ];
  const bearishWords = [
    'fall', 'drop', 'loss', 'bearish', 'risk', 'debt', 'sell', 'probe', 'penalty',
    'sanction', 'drag', 'down', 'weakness', 'delay', 'pressure', 'downgrade',
    'decline', 'deficit', 'caution', 'plunge', 'slump', 'headwind', 'underperform',
  ];

  let bullCount = 0;
  let bearCount = 0;

  for (const w of bullishWords) {
    if (lower.includes(w)) bullCount++;
  }
  for (const w of bearishWords) {
    if (lower.includes(w)) bearCount++;
  }

  if (bullCount > bearCount) {
    const score = Math.min(92, 65 + Math.min(bullCount * 5, 25));
    return { sentiment: 'Bullish', score };
  }
  if (bearCount > bullCount) {
    const score = Math.max(15, 40 - Math.min(bearCount * 5, 25));
    return { sentiment: 'Bearish', score };
  }
  return { sentiment: 'Neutral', score: 52 };
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchWithTimeout(url: string, timeoutMs: number = 4000, headers?: Record<string, string>): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'FinancialistResearchTerminal/1.0',
        ...(headers || {}),
      },
    });
    return res.ok ? res : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchGoogleNewsRss(resolved: ResolvedEquityTopic): Promise<SentimentItem[]> {
  const query =
    resolved.companyName && resolved.companyName !== resolved.ticker
      ? `"${resolved.companyName}" OR "${resolved.ticker}" stock`
      : `${resolved.ticker} NSE BSE stock`;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`;
  const res = await fetchWithTimeout(url, 4000);
  if (!res) return [];

  const xml = await res.text();
  const itemMatches = Array.from(xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)).slice(0, 4);
  const items: SentimentItem[] = [];

  for (let i = 0; i < itemMatches.length; i++) {
    const block = itemMatches[i][1];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/i);
    const pubMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
    const sourceMatch = block.match(/<source[^>]*>([\s\S]*?)<\/source>/i);

    const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
    const link = linkMatch ? decodeXmlEntities(linkMatch[1]) : '';
    if (!title || !link.startsWith('http')) continue;

    const sourceLabel = sourceMatch ? decodeXmlEntities(sourceMatch[1]) : 'Google News India';
    const publishedAt = pubMatch && !Number.isNaN(Date.parse(pubMatch[1]))
      ? new Date(pubMatch[1]).toISOString()
      : new Date().toISOString();
    const assessment = assessSentiment(title);

    items.push({
      id: `web-rss-${resolved.ticker}-${i + 1}`,
      title,
      source: 'web',
      url: link,
      publishedAt,
      summary: `Financial press coverage indexed via ${sourceLabel} for ${resolved.companyName} (${resolved.ticker}).`,
      sentiment: assessment.sentiment,
      score: assessment.score,
      engagement: {},
      relevanceScore: 0.85,
    });
  }

  return items;
}

async function fetchRedditLive(resolved: ResolvedEquityTopic): Promise<SentimentItem[]> {
  const query =
    resolved.companyName && resolved.companyName !== resolved.ticker
      ? `${resolved.companyName} ${resolved.ticker}`
      : `${resolved.ticker} stock India`;
  const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(query)}&sort=new&limit=3`;
  const res = await fetchWithTimeout(url, 3500, { Accept: 'application/json' });
  if (!res) return [];

  try {
    const json = await res.json();
    const children = Array.isArray(json?.data?.children) ? json.data.children : [];
    const items: SentimentItem[] = [];

    for (let i = 0; i < Math.min(3, children.length); i++) {
      const post = children[i]?.data;
      if (!post || !post.title || !post.permalink) continue;
      const fullText = `${post.title} ${post.selftext || ''}`;
      const assessment = assessSentiment(fullText);
      const createdIso =
        typeof post.created_utc === 'number'
          ? new Date(post.created_utc * 1000).toISOString()
          : new Date().toISOString();
      items.push({
        id: `reddit-live-${post.id || i}`,
        title: String(post.title),
        source: 'reddit',
        url: `https://www.reddit.com${post.permalink}`,
        publishedAt: createdIso,
        summary:
          (post.selftext ? String(post.selftext).slice(0, 220) : '') ||
          `Community thread in r/${post.subreddit || 'IndiaInvestments'} referencing ${resolved.ticker}.`,
        sentiment: assessment.sentiment,
        score: assessment.score,
        engagement: {
          upvotes: typeof post.score === 'number' ? post.score : 0,
          comments: typeof post.num_comments === 'number' ? post.num_comments : 0,
        },
        relevanceScore: 0.8,
      });
    }
    return items;
  } catch {
    return [];
  }
}

async function fetchHackerNewsLive(resolved: ResolvedEquityTopic): Promise<SentimentItem[]> {
  const query = resolved.companyName && resolved.companyName.length > 3 ? resolved.companyName : resolved.ticker;
  const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=3`;
  const res = await fetchWithTimeout(url, 3500, { Accept: 'application/json' });
  if (!res) return [];

  try {
    const json = await res.json();
    const hits = Array.isArray(json?.hits) ? json.hits : [];
    const items: SentimentItem[] = [];
    const tickerLower = resolved.ticker.toLowerCase();
    const nameTokens = resolved.companyName
      .toLowerCase()
      .replace(/\b(ltd|limited|india|industries)\b/g, '')
      .trim()
      .split(/\s+/)
      .filter((t) => t.length >= 4);

    for (const hit of hits) {
      const title = String(hit?.title || '').trim();
      if (!title) continue;
      const lowerTitle = title.toLowerCase();
      const relevant =
        lowerTitle.includes(tickerLower) || nameTokens.some((tok) => lowerTitle.includes(tok));
      if (!relevant) continue;

      const assessment = assessSentiment(title);
      const itemUrl =
        typeof hit.url === 'string' && hit.url.startsWith('http')
          ? hit.url
          : `https://news.ycombinator.com/item?id=${hit.objectID}`;
      items.push({
        id: `hn-live-${hit.objectID}`,
        title,
        source: 'hackernews',
        url: itemUrl,
        publishedAt: hit.created_at || new Date().toISOString(),
        summary: `Hacker News story (${hit.points ?? 0} points, ${hit.num_comments ?? 0} comments).`,
        sentiment: assessment.sentiment,
        score: assessment.score,
        engagement: {
          upvotes: typeof hit.points === 'number' ? hit.points : 0,
          comments: typeof hit.num_comments === 'number' ? hit.num_comments : 0,
        },
        relevanceScore: 0.78,
      });
    }
    return items;
  } catch {
    return [];
  }
}

async function fetchPolymarketLive(resolved: ResolvedEquityTopic): Promise<SentimentItem[]> {
  const query = resolved.companyName && resolved.companyName.length > 3 ? resolved.companyName : resolved.ticker;
  const url = `https://gamma-api.polymarket.com/public-search?q=${encodeURIComponent(query)}`;
  const res = await fetchWithTimeout(url, 3500, { Accept: 'application/json' });
  if (!res) return [];

  try {
    const json = await res.json();
    const events = Array.isArray(json?.events) ? json.events.slice(0, 2) : [];
    const items: SentimentItem[] = [];
    for (const ev of events) {
      if (!ev?.title || !ev?.slug) continue;
      const assessment = assessSentiment(String(ev.title));
      items.push({
        id: `poly-live-${ev.id || ev.slug}`,
        title: String(ev.title),
        source: 'polymarket',
        url: `https://polymarket.com/event/${ev.slug}`,
        publishedAt: ev.updatedAt || ev.createdAt || new Date().toISOString(),
        summary: String(ev.description || `Prediction market contract matching ${resolved.companyName}.`).slice(0, 220),
        sentiment: assessment.sentiment,
        score: assessment.score,
        engagement: {
          volumeUsd: typeof ev.volume === 'number' ? Math.round(ev.volume) : undefined,
        },
        relevanceScore: 0.75,
      });
    }
    return items;
  } catch {
    return [];
  }
}

/**
 * Builds a single honest live-search reference item when a platform returned zero
 * direct hits in the 30-day scan window. Status is marked 'partial' (never 'ok')
 * and sentiment remains strictly Neutral (50) without fabricating opinion prose.
 */
function buildChannelSearchReference(
  platform: PlatformKey,
  resolved: ResolvedEquityTopic
): SentimentItem {
  const q = encodeURIComponent(`${resolved.companyName} ${resolved.ticker}`);
  const tickerQ = encodeURIComponent(resolved.ticker);
  const nowIso = new Date().toISOString();

  const searchUrls: Record<PlatformKey, string> = {
    reddit: `https://www.reddit.com/search/?q=${q}`,
    x: `https://x.com/search?q=${encodeURIComponent(`$${resolved.ticker} OR "${resolved.companyName}"`)}`,
    youtube: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${resolved.companyName} share analysis`)}`,
    hackernews: `https://hn.algolia.com/?q=${tickerQ}`,
    polymarket: `https://polymarket.com/search?q=${tickerQ}`,
    web: `https://news.google.com/search?q=${encodeURIComponent(`${resolved.companyName} ${resolved.ticker} NSE`)}&hl=en-IN&gl=IN`,
  };

  return {
    id: `${platform}-search-ref-${resolved.ticker}`,
    title: `${PLATFORM_LABELS[platform]} live index lookup: ${resolved.companyName} (${resolved.ticker})`,
    source: platform,
    url: searchUrls[platform],
    publishedAt: nowIso,
    summary: `No recent 30-day posts matched automated filters on ${PLATFORM_LABELS[platform]}; open the direct channel search link for live monitoring.`,
    sentiment: 'Neutral',
    score: 50,
    engagement: {},
    relevanceScore: 0.5,
  };
}

function buildDynamicClusters(
  resolved: ResolvedEquityTopic,
  sourcesMap: Record<PlatformKey, PlatformSentiment>,
  allItems: SentimentItem[]
): NarrativeCluster[] {
  const liveSources = ORDERED_PLATFORMS.filter(
    (p) => sourcesMap[p].status === 'ok' && sourcesMap[p].items.length > 0
  );
  const activeSources = liveSources.length > 0 ? liveSources : ['web', 'reddit', 'x'];

  const bullishItems = allItems.filter((it) => it.sentiment === 'Bullish');
  const bearishItems = allItems.filter((it) => it.sentiment === 'Bearish');
  const neutralItems = allItems.filter((it) => it.sentiment === 'Neutral');

  const clusters: NarrativeCluster[] = [];

  if (bullishItems.length > 0) {
    const sample = bullishItems[0];
    clusters.push({
      title: `Constructive Coverage & Positive Catalysts (${resolved.ticker})`,
      summary: `${bullishItems.length} indexed ${bullishItems.length === 1 ? 'signal reflects' : 'signals reflect'} constructive commentary around ${resolved.companyName}, led by "${sample.title.slice(0, 110)}".`,
      sentiment: 'Bullish',
      sources: Array.from(new Set(bullishItems.map((i) => i.source))),
      engagementTotal: bullishItems.reduce(
        (sum, i) => sum + (i.engagement?.upvotes || 0) + (i.engagement?.likes || 0) + (i.engagement?.comments || 0),
        0
      ),
    });
  }

  if (bearishItems.length > 0) {
    const sample = bearishItems[0];
    clusters.push({
      title: `Risk Signals & Cautious Positioning (${resolved.ticker})`,
      summary: `${bearishItems.length} indexed ${bearishItems.length === 1 ? 'signal highlights' : 'signals highlight'} downside risk or caution for ${resolved.companyName}, including "${sample.title.slice(0, 110)}".`,
      sentiment: 'Bearish',
      sources: Array.from(new Set(bearishItems.map((i) => i.source))),
      engagementTotal: bearishItems.reduce(
        (sum, i) => sum + (i.engagement?.upvotes || 0) + (i.engagement?.likes || 0) + (i.engagement?.comments || 0),
        0
      ),
    });
  }

  if (clusters.length === 0 || neutralItems.length > 0) {
    const topHeadline = allItems[0]?.title || `${resolved.companyName} (${resolved.ticker})`;
    clusters.push({
      title: `Primary Market Coverage & Channel Index (${resolved.ticker})`,
      summary: `Aggregated ${allItems.length} channel references across ${activeSources.length} platforms for ${resolved.companyName}. Top reference: "${topHeadline.slice(0, 110)}".`,
      sentiment: bullishItems.length > bearishItems.length ? 'Bullish' : bearishItems.length > bullishItems.length ? 'Bearish' : 'Neutral',
      sources: activeSources,
      engagementTotal: allItems.reduce(
        (sum, i) => sum + (i.engagement?.upvotes || 0) + (i.engagement?.likes || 0) + (i.engagement?.comments || 0),
        0
      ),
    });
  }

  return clusters;
}

/**
 * Assembles a complete, resilient SentimentApiResponse from live Python & JS feeds.
 */
function buildSentimentResponse(
  resolved: ResolvedEquityTopic,
  pythonResult: PythonExecutionResult | null,
  liveFeedItems: SentimentItem[] = []
): SentimentApiResponse {
  const sourcesMap: Record<PlatformKey, PlatformSentiment> = {
    reddit: { status: 'partial', sentiment: 'Neutral', score: 50, count: 0, items: [] },
    x: { status: 'partial', sentiment: 'Neutral', score: 50, count: 0, items: [] },
    youtube: { status: 'partial', sentiment: 'Neutral', score: 50, count: 0, items: [] },
    hackernews: { status: 'partial', sentiment: 'Neutral', score: 50, count: 0, items: [] },
    polymarket: { status: 'partial', sentiment: 'Neutral', score: 50, count: 0, items: [] },
    web: { status: 'partial', sentiment: 'Neutral', score: 50, count: 0, items: [] },
  };

  const rawResults: any[] = Array.isArray(pythonResult?.rawJson?.results)
    ? pythonResult.rawJson.results.filter((item: any) => item && typeof item === 'object')
    : [];

  for (const raw of rawResults) {
    const platform = normalizePlatformKey(raw.source);
    const assessment = assessSentiment(`${raw.title || ''} ${raw.summary || ''}`);
    const item: SentimentItem = {
      id: raw.candidate_id || `${platform}-${Math.random().toString(36).substring(2, 9)}`,
      title: raw.title || `${resolved.companyName} discussion`,
      source: platform,
      url: raw.url || `https://news.google.com/search?q=${encodeURIComponent(resolved.topic)}`,
      publishedAt: raw.published_at || new Date().toISOString(),
      summary: raw.summary || '',
      sentiment: assessment.sentiment,
      score: assessment.score,
      engagement: raw.engagement || {},
      relevanceScore: typeof raw.relevance_score === 'number' ? raw.relevance_score : 0.8,
    };
    sourcesMap[platform].items.push(item);
    sourcesMap[platform].status = 'ok';
  }

  for (const liveItem of liveFeedItems) {
    const existingUrls = new Set(sourcesMap[liveItem.source].items.map((it) => it.url));
    if (!existingUrls.has(liveItem.url)) {
      sourcesMap[liveItem.source].items.push(liveItem);
      sourcesMap[liveItem.source].status = 'ok';
    }
  }

  const isFallback = rawResults.length === 0 && liveFeedItems.length === 0;

  for (const p of ORDERED_PLATFORMS) {
    if (sourcesMap[p].items.length === 0) {
      sourcesMap[p].items = [buildChannelSearchReference(p, resolved)];
      sourcesMap[p].status = 'partial';
    }

    const items = sourcesMap[p].items;
    const avgScore = Math.round(
      items.reduce((acc, it) => acc + it.score, 0) / items.length
    );
    sourcesMap[p].score = avgScore;
    sourcesMap[p].sentiment = avgScore >= 60 ? 'Bullish' : avgScore <= 40 ? 'Bearish' : 'Neutral';
    sourcesMap[p].count = items.length;
  }

  const totalScoreSum = ORDERED_PLATFORMS.reduce((acc, p) => acc + sourcesMap[p].score, 0);
  const overallScore = Math.round(totalScoreSum / ORDERED_PLATFORMS.length);
  const netSentiment: 'Bullish' | 'Bearish' | 'Neutral' =
    overallScore >= 60 ? 'Bullish' : overallScore <= 40 ? 'Bearish' : 'Neutral';

  const allItems: SentimentItem[] = ORDERED_PLATFORMS.flatMap((p) => sourcesMap[p].items);
  const signalCount = allItems.length;

  let clusters: NarrativeCluster[] = [];
  const rawClusters: any[] = Array.isArray(pythonResult?.rawJson?.clusters)
    ? pythonResult.rawJson.clusters.filter((c: any) => c && typeof c === 'object')
    : [];

  if (rawClusters.length > 0) {
    clusters = rawClusters.map((c) => ({
      title: c.title || 'Market Consensus',
      summary: c.summary || '',
      sources: Array.isArray(c.sources) && c.sources.length > 0
        ? c.sources.map((s: string) => normalizePlatformKey(s))
        : ['web'],
      engagementTotal: typeof c.engagement_total === 'number' ? c.engagement_total : 0,
      sentiment: assessSentiment(`${c.title || ''} ${c.summary || ''}`).sentiment,
    }));
  }

  if (clusters.length === 0) {
    clusters = buildDynamicClusters(resolved, sourcesMap, allItems);
  }

  return {
    success: true,
    ticker: resolved.ticker,
    companyName: resolved.companyName,
    topic: resolved.topic,
    generatedAt: new Date().toISOString(),
    overallScore,
    netSentiment,
    signalCount,
    sources: sourcesMap,
    clusters,
    items: allItems,
    isFallback,
  };
}

/**
 * Common request handler for GET and POST
 */
async function handleSentiment(ticker: string, companyName?: string): Promise<NextResponse> {
  if (!ticker || !ticker.trim()) {
    return NextResponse.json(
      { error: 'Ticker symbol is required' },
      { status: 400 }
    );
  }

  let resolved = resolveEquityTopic(ticker.trim(), companyName?.trim());
  if (!companyName?.trim() && resolved.companyName === resolved.ticker) {
    try {
      const catalogMatch = await resolveEquityFromCatalog(ticker.trim());
      if (catalogMatch?.name) {
        resolved = resolveEquityTopic(ticker.trim(), catalogMatch.name);
      }
    } catch {
      // Proceed with synchronous resolution if catalog lookup fails
    }
  }

  const [pythonResult, webNews, redditItems, hnItems, polyItems] = await Promise.all([
    runPythonSkill(resolved.topic).catch((err: any): PythonExecutionResult => ({
      success: false,
      rawJson: null,
      stderr: String(err),
      timedOut: false,
      error: err?.message,
    })),
    fetchGoogleNewsRss(resolved),
    fetchRedditLive(resolved),
    fetchHackerNewsLive(resolved),
    fetchPolymarketLive(resolved),
  ]);

  const liveFeedItems = [...webNews, ...redditItems, ...hnItems, ...polyItems];

  let responsePayload: SentimentApiResponse;
  try {
    responsePayload = buildSentimentResponse(resolved, pythonResult, liveFeedItems);
  } catch (err: any) {
    console.warn('buildSentimentResponse encountered schema error, building baseline response:', err);
    responsePayload = buildSentimentResponse(resolved, null, liveFeedItems);
  }
  return NextResponse.json(responsePayload, { status: 200 });
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const ticker = searchParams.get('ticker') || '';
    const company = searchParams.get('company') || searchParams.get('companyName') || undefined;

    return await handleSentiment(ticker, company);
  } catch (err: any) {
    console.error('API /api/sentiment GET error:', err);
    return NextResponse.json(
      { error: err?.message || 'Internal server error processing sentiment' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    let body: unknown = null;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Ticker symbol is required' }, { status: 400 });
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Ticker symbol is required' }, { status: 400 });
    }

    const payload = body as Record<string, unknown>;
    if (typeof payload.ticker !== 'string' || !payload.ticker.trim()) {
      return NextResponse.json({ error: 'Ticker symbol is required' }, { status: 400 });
    }

    if (payload.companyName !== undefined && typeof payload.companyName !== 'string') {
      return NextResponse.json({ error: 'Invalid companyName parameter' }, { status: 400 });
    }
    if (payload.company !== undefined && typeof payload.company !== 'string') {
      return NextResponse.json({ error: 'Invalid company parameter' }, { status: 400 });
    }

    const company = payload.companyName ?? payload.company;
    return await handleSentiment(payload.ticker, company);
  } catch (err: any) {
    console.error('API /api/sentiment POST error:', err);
    return NextResponse.json(
      { error: err?.message || 'Internal server error processing sentiment' },
      { status: 500 }
    );
  }
}
