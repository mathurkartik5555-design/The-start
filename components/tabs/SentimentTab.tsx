'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { CompanyAnalysis } from '@/lib/types';
import {
  Activity,
  TrendingUp,
  TrendingDown,
  Minus,
  RefreshCw,
  ExternalLink,
  MessageSquare,
  Globe,
  Radio,
  Share2,
  Video,
  Terminal,
  Target,
  Sparkles,
  AlertCircle,
  ThumbsUp,
  MessageCircle,
  Eye,
  Percent,
  DollarSign,
  Search,
  Clock,
} from 'lucide-react';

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

export interface SentimentTabProps {
  analysis: CompanyAnalysis | null;
}

interface PlatformMeta {
  key: PlatformKey;
  name: string;
  shortName: string;
  tagline: string;
  icon: React.ReactNode;
}

const PLATFORM_META: Record<PlatformKey, PlatformMeta> = {
  reddit: {
    key: 'reddit',
    name: 'Reddit Discussions',
    shortName: 'Reddit',
    tagline: 'r/IndianStockMarket & Dalal Street',
    icon: <MessageSquare className="w-4 h-4 text-[var(--chart-series-3)]" strokeWidth={1.6} />,
  },
  x: {
    key: 'x',
    name: 'X (FinTwit)',
    shortName: 'X / Twitter',
    tagline: 'Cashtag Mentions & Momentum',
    icon: <Share2 className="w-4 h-4 text-[var(--chart-series-2)]" strokeWidth={1.6} />,
  },
  youtube: {
    key: 'youtube',
    name: 'YouTube Coverage',
    shortName: 'YouTube',
    tagline: 'Equity Deep Dives & Results Reviews',
    icon: <Video className="w-4 h-4 text-[var(--chart-series-6)]" strokeWidth={1.6} />,
  },
  hackernews: {
    key: 'hackernews',
    name: 'Hacker News',
    shortName: 'Hacker News',
    tagline: 'Developer Architecture & Tech Footprint',
    icon: <Terminal className="w-4 h-4 text-[var(--chart-series-3)]" strokeWidth={1.6} />,
  },
  polymarket: {
    key: 'polymarket',
    name: 'Polymarket Odds',
    shortName: 'Polymarket',
    tagline: 'Prediction Contracts & Macro Outperformance',
    icon: <Target className="w-4 h-4 text-[var(--chart-series-5)]" strokeWidth={1.6} />,
  },
  web: {
    key: 'web',
    name: 'Financial Press',
    shortName: 'Financial Press',
    tagline: 'Livemint, Moneycontrol & ET Editorial',
    icon: <Globe className="w-4 h-4 text-[var(--chart-series-1)]" strokeWidth={1.6} />,
  },
};

const ORDERED_PLATFORMS: PlatformKey[] = ['reddit', 'x', 'youtube', 'hackernews', 'polymarket', 'web'];

export default function SentimentTab({ analysis }: SentimentTabProps) {
  const [sentimentState, setSentimentState] = useState<{
    requestTicker: string;
    data: SentimentApiResponse;
  } | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activePlatformFilter, setActivePlatformFilter] = useState<'all' | PlatformKey>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);

  useEffect(() => {
    const ticker = analysis?.tickerSymbol?.trim();
    if (!ticker) return;

    let isMounted = true;
    const controller = new AbortController();

    const loadSentiment = async () => {
      setLoading(true);
      setError(null);
      try {
        const queryParams = new URLSearchParams({
          ticker,
          company: analysis?.companyName || '',
        });

        const res = await fetch(`/api/sentiment?${queryParams.toString()}`, {
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
          },
        });

        if (!res.ok) {
          throw new Error(`API error HTTP ${res.status}: ${res.statusText}`);
        }

        const data: SentimentApiResponse = await res.json();
        if (isMounted) {
          if (!data.success && (data as unknown as { error?: string }).error) {
            throw new Error((data as unknown as { error?: string }).error);
          }
          setSentimentState({ requestTicker: ticker.toUpperCase(), data });
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError' || !isMounted) return;
        console.error('Sentiment fetch error:', err);
        setError((err as Error)?.message || 'Failed to fetch sentiment analysis');
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadSentiment();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [analysis?.tickerSymbol, analysis?.companyName, refreshTrigger]);

  const normalizedRequestTicker = analysis?.tickerSymbol?.trim().toUpperCase() || '';
  const activeData =
    normalizedRequestTicker &&
    sentimentState &&
    (sentimentState.requestTicker === normalizedRequestTicker ||
      sentimentState.data.ticker?.toUpperCase() === normalizedRequestTicker)
      ? sentimentState.data
      : null;

  const filteredItems = useMemo(() => {
    if (!activeData?.items) return [];
    let items = activeData.items;

    if (activePlatformFilter !== 'all') {
      items = items.filter((it) => it.source === activePlatformFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      items = items.filter(
        (it) =>
          (it.title || '').toLowerCase().includes(q) ||
          (it.summary || '').toLowerCase().includes(q) ||
          (it.sentiment || '').toLowerCase().includes(q)
      );
    }

    return items;
  }, [activeData, activePlatformFilter, searchQuery]);

  const getSentimentTone = (sentiment: 'Bullish' | 'Bearish' | 'Neutral') => {
    if (sentiment === 'Bullish') {
      return {
        badge:
          'bg-[var(--status-positive-bg)] text-[var(--status-positive)] border border-[var(--status-positive-border)]',
        text: 'text-[var(--status-positive)]',
        bg: 'bg-[var(--status-positive)]',
        icon: <TrendingUp className="w-3.5 h-3.5" strokeWidth={1.6} />,
      };
    }
    if (sentiment === 'Bearish') {
      return {
        badge:
          'bg-[var(--status-negative-bg)] text-[var(--status-negative)] border border-[var(--status-negative-border)]',
        text: 'text-[var(--status-negative)]',
        bg: 'bg-[var(--status-negative)]',
        icon: <TrendingDown className="w-3.5 h-3.5" strokeWidth={1.6} />,
      };
    }
    return {
      badge:
        'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]',
      text: 'text-[var(--status-warning)]',
      bg: 'bg-[var(--status-warning)]',
      icon: <Minus className="w-3.5 h-3.5" strokeWidth={1.6} />,
    };
  };

  const getScoreVisuals = (score: number) => {
    if (score >= 60) {
      return {
        color: 'text-[var(--status-positive)]',
        stroke: 'var(--status-positive)',
        label: 'Bullish Consensus',
      };
    }
    if (score > 40) {
      return {
        color: 'text-[var(--status-warning)]',
        stroke: 'var(--status-warning)',
        label: 'Neutral / Balanced',
      };
    }
    return {
      color: 'text-[var(--status-negative)]',
      stroke: 'var(--status-negative)',
      label: 'Bearish Caution',
    };
  };

  const formatItemDate = (isoString?: string) => {
    if (!isoString) return 'Recent';
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
    } catch {
      return 'Recent';
    }
  };

  // 1. EMPTY / UNSELECTED STATE
  if (!analysis || !normalizedRequestTicker) {
    return (
      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-8 sm:p-12 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] flex items-center justify-center mx-auto text-[var(--text-muted)]">
          <Activity className="w-6 h-6" strokeWidth={1.6} />
        </div>
        <div className="max-w-md mx-auto space-y-2">
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            Awaiting Indian equity selection
          </h3>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            Select an NSE or BSE listed equity from the terminal search bar to scan sentiment across
            Reddit, X, YouTube, Hacker News, Polymarket, and the financial press.
          </p>
        </div>
      </div>
    );
  }

  // 2. LOADING STATE (Hairline Status + Theme-Aware Shimmer Skeleton)
  if ((loading || !error) && !activeData) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
              <RefreshCw
                className="w-4 h-4 text-[var(--accent-primary)] animate-spin motion-reduce:animate-none"
                strokeWidth={1.6}
              />
            </div>
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-mono font-medium text-[var(--accent-primary)] truncate">
                Scanning 6 social &amp; press channels · {analysis.tickerSymbol}
              </p>
              <p className="text-xs text-[var(--text-secondary)] truncate">
                Aggregating Reddit, X, YouTube, Hacker News, Polymarket &amp; financial press...
              </p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border border-[var(--border-hairline)] shrink-0">
            30D scan
          </span>
        </div>

        <div className="space-y-6">
          <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline-subtle)]">
              <div className="h-4 w-48 rounded animate-shimmer" />
              <div className="h-4 w-24 rounded animate-shimmer" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-4 flex items-center gap-4">
                <div className="w-24 h-24 rounded-full animate-shimmer" />
                <div className="space-y-2 flex-1">
                  <div className="h-6 w-20 rounded animate-shimmer" />
                  <div className="h-3 w-32 rounded animate-shimmer" />
                </div>
              </div>
              <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="h-16 rounded-lg animate-shimmer" />
                <div className="h-16 rounded-lg animate-shimmer" />
                <div className="h-16 rounded-lg animate-shimmer" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-44 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="h-4 w-28 rounded animate-shimmer" />
                  <div className="h-4 w-12 rounded animate-shimmer" />
                </div>
                <div className="h-2 w-full rounded animate-shimmer" />
                <div className="h-12 rounded-lg animate-shimmer" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 3. ERROR STATE (with Retry)
  if (error && !activeData) {
    return (
      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--status-negative-border)] p-6 space-y-4">
        <div className="flex items-start gap-3">
          <AlertCircle
            className="w-5 h-5 text-[var(--status-negative)] shrink-0 mt-0.5"
            strokeWidth={1.6}
          />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-[var(--status-negative)]">
              Sentiment analysis stream error
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setRefreshTrigger((c) => c + 1)}
          className="px-4 py-2 rounded-lg text-xs font-medium bg-[var(--status-negative-bg)] hover:opacity-90 text-[var(--status-negative)] border border-[var(--status-negative-border)] transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.6} />
          <span>Retry sentiment query</span>
        </button>
      </div>
    );
  }

  const overallScore = activeData?.overallScore ?? 50;
  const netSentiment = activeData?.netSentiment ?? 'Neutral';
  const signalCount = activeData?.signalCount ?? 0;
  const scoreVisuals = getScoreVisuals(overallScore);
  const netTone = getSentimentTone(netSentiment);

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (overallScore / 100) * circumference;

  return (
    <div className="space-y-6">
      {/* EXECUTIVE SENTIMENT SCORECARD & 30-DAY RADAR GAUGE */}
      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[var(--border-hairline-subtle)] gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)]">
              <Activity className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  30-day multi-platform social intelligence
                </span>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)] tabular-nums">
                  {analysis.tickerSymbol}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Aggregated sentiment across 6 social, video, community, prediction, and editorial channels
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px] font-mono bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-positive)]" />
              <span>30-day signal radar</span>
            </div>

            <button
              type="button"
              onClick={() => setRefreshTrigger((c) => c + 1)}
              disabled={loading}
              title="Refresh sentiment scan"
              aria-label="Refresh sentiment scan"
              className="p-2 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:opacity-50 disabled:active:scale-100 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[var(--accent-primary)]' : ''}`}
                strokeWidth={1.6}
              />
            </button>
          </div>
        </div>

        {/* Scorecard Body: Gauge + Metric Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-5">
          <div className="lg:col-span-5 flex items-center gap-5 sm:gap-6">
            <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
              <svg
                className="w-28 h-28 transform -rotate-90"
                viewBox="0 0 96 96"
                role="img"
                aria-label={`Composite sentiment index ${overallScore} out of 100`}
              >
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  stroke="var(--border-hairline)"
                  strokeWidth="8"
                  fill="transparent"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  stroke={scoreVisuals.stroke}
                  strokeWidth="8"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  fill="transparent"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span
                  className={`text-2xl font-semibold font-mono tracking-tight tabular-nums ${scoreVisuals.color}`}
                >
                  {overallScore}
                </span>
                <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                  / 100
                </span>
              </div>
            </div>

            <div className="space-y-2 min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-medium font-sans flex items-center gap-1.5 ${netTone.badge}`}
                >
                  {netTone.icon}
                  <span>{netSentiment}</span>
                </span>
              </div>
              <h4 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                Composite sentiment index
              </h4>
              <p className="text-xs text-[var(--text-secondary)]">
                {scoreVisuals.label} across retail &amp; institutional discussions.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] space-y-1">
              <div className="flex items-center justify-between text-[var(--text-secondary)]">
                <span className="text-[11px] font-medium">Signals indexed</span>
                <Activity className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.6} />
              </div>
              <div className="text-lg font-semibold font-mono text-[var(--text-primary)] tabular-nums">
                {signalCount}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                Across 6 platforms
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] space-y-1">
              <div className="flex items-center justify-between text-[var(--text-secondary)]">
                <span className="text-[11px] font-medium">Net tone</span>
                <span className={netTone.text}>{netTone.icon}</span>
              </div>
              <div className={`text-lg font-semibold font-mono ${netTone.text}`}>
                {netSentiment}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                Weighted composite
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] space-y-1 col-span-2 sm:col-span-1">
              <div className="flex items-center justify-between text-[var(--text-secondary)]">
                <span className="text-[11px] font-medium">Window</span>
                <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.6} />
              </div>
              <div className="text-lg font-semibold font-mono text-[var(--text-primary)] tabular-nums">
                30 days
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                Rolling lookback
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 6-PLATFORM DEDICATED BREAKDOWN GRID */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Channel breakdown (6 platforms)
            </span>
          </div>
          <span className="text-xs font-mono text-[var(--text-muted)]">
            Real-time platform synthesis
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ORDERED_PLATFORMS.map((platformKey) => {
            const meta = PLATFORM_META[platformKey];
            const platformData: PlatformSentiment | undefined = activeData?.sources?.[platformKey];
            const score = platformData?.score ?? 50;
            const sentiment = platformData?.sentiment ?? 'Neutral';
            const count = platformData?.count ?? 0;
            const topItem = platformData?.items?.[0];
            const tone = getSentimentTone(sentiment);

            return (
              <div
                key={platformKey}
                className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--border-hairline-strong)] p-5 flex flex-col justify-between space-y-3 transition-[border-color] duration-150 group"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-2 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] shrink-0">
                        {meta.icon}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {meta.name}
                        </h4>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {meta.tagline}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium font-mono shrink-0 ${tone.badge}`}
                    >
                      {sentiment}
                    </span>
                  </div>

                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-[var(--text-secondary)]">Channel score</span>
                      <span className={`font-semibold tabular-nums ${tone.text}`}>
                        {score}/100
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${tone.bg}`}
                        style={{ width: `${Math.min(100, Math.max(8, score))}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] space-y-1 text-xs">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                    <span>
                      {count} {count === 1 ? 'signal' : 'signals'}
                    </span>
                    {typeof topItem?.engagement?.upvotes === 'number' && (
                      <span className="flex items-center gap-1">
                        <ThumbsUp className="w-3 h-3" strokeWidth={1.6} />
                        <span>{topItem.engagement.upvotes}</span>
                      </span>
                    )}
                    {typeof topItem?.engagement?.likes === 'number' && (
                      <span className="flex items-center gap-1">
                        <ThumbsUp className="w-3 h-3" strokeWidth={1.6} />
                        <span>{topItem.engagement.likes}</span>
                      </span>
                    )}
                    {typeof topItem?.engagement?.views === 'number' && (
                      <span className="flex items-center gap-1">
                        <Eye className="w-3 h-3" strokeWidth={1.6} />
                        <span>{topItem.engagement.views.toLocaleString()}</span>
                      </span>
                    )}
                    {typeof topItem?.engagement?.probability === 'number' && (
                      <span className="flex items-center gap-1 text-[var(--accent-primary)]">
                        <Percent className="w-3 h-3" strokeWidth={1.6} />
                        <span>{Math.round(topItem.engagement.probability * 100)}%</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-snug">
                    {topItem?.summary || topItem?.title || 'Continuous monitoring active.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActivePlatformFilter(platformKey);
                    const el = document.getElementById('sentiment-citations-feed');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="w-full py-2 text-center text-[11px] font-mono font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] rounded-lg border border-transparent hover:border-[var(--border-hairline)] transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] flex items-center justify-center gap-2 cursor-pointer tabular-nums"
                >
                  <span>View channel citations ({count})</span>
                  <ExternalLink className="w-3 h-3" strokeWidth={1.6} />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* THEMATIC NARRATIVE CLUSTERS */}
      {activeData?.clusters && activeData.clusters.length > 0 && (
        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline-subtle)]">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" strokeWidth={1.6} />
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Thematic narrative clusters &amp; catalysts
              </span>
            </div>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              Cross-platform synthesis
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {activeData.clusters.map((cluster, idx) => {
              const clusterTone = getSentimentTone(cluster.sentiment || 'Neutral');
              return (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] hover:border-[var(--border-hairline-strong)] transition-[border-color] duration-150 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium font-mono ${clusterTone.badge}`}
                      >
                        {cluster.sentiment || 'Consensus'}
                      </span>
                      {cluster.engagementTotal > 0 && (
                        <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                          {cluster.engagementTotal} engagements
                        </span>
                      )}
                    </div>
                    <h5 className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                      {cluster.title}
                    </h5>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {cluster.summary}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[var(--border-hairline-subtle)] flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">Sources:</span>
                    {(cluster.sources || []).map((srcKey, sIdx) => {
                      const pMeta = PLATFORM_META[srcKey as PlatformKey];
                      return (
                        <span
                          key={sIdx}
                          className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-hairline)]"
                        >
                          {pMeta?.shortName || srcKey}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* INTERACTIVE EVIDENCE & CITATION FEED */}
      <div
        id="sentiment-citations-feed"
        className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[var(--border-hairline-subtle)] gap-3">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.6} />
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Interactive evidence &amp; citation feed
            </span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2"
              strokeWidth={1.6}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter citations by keyword..."
              aria-label="Filter sentiment citations by keyword"
              className="w-full bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline)] focus:border-[var(--border-hairline-strong)] rounded-lg pl-8 pr-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
          </div>
        </div>

        {/* Platform Filter Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setActivePlatformFilter('all')}
            aria-pressed={activePlatformFilter === 'all'}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer tabular-nums border ${
              activePlatformFilter === 'all'
                ? 'bg-[var(--bg-surface-active)] text-[var(--text-on-active)] border-[var(--border-hairline-strong)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] border-transparent'
            }`}
          >
            All signals ({activeData?.items?.length || 0})
          </button>
          {ORDERED_PLATFORMS.map((pKey) => {
            const meta = PLATFORM_META[pKey];
            const count = activeData?.sources?.[pKey]?.count || 0;
            const isActive = activePlatformFilter === pKey;
            return (
              <button
                key={pKey}
                type="button"
                onClick={() => setActivePlatformFilter(pKey)}
                aria-pressed={isActive}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] flex items-center gap-2 cursor-pointer border ${
                  isActive
                    ? 'bg-[var(--bg-surface-active)] text-[var(--text-on-active)] border-[var(--border-hairline-strong)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] border-transparent'
                }`}
              >
                <span>{meta.shortName}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[11px] font-mono tabular-nums ${
                    isActive
                      ? 'bg-[var(--bg-surface)]/20 text-[var(--text-on-active)]'
                      : 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Citation Items List */}
        {filteredItems.length === 0 ? (
          <div className="py-8 text-center space-y-2 text-[var(--text-muted)]">
            <p className="text-xs sm:text-sm">
              No citation items found matching your current filter criteria.
            </p>
            <button
              type="button"
              onClick={() => {
                setActivePlatformFilter('all');
                setSearchQuery('');
              }}
              className="text-xs text-[var(--accent-primary)] hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredItems.map((item) => {
              const meta = PLATFORM_META[item.source] || PLATFORM_META.web;
              const tone = getSentimentTone(item.sentiment);

              return (
                <div
                  key={item.id}
                  className="p-4 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-hairline-subtle)] hover:border-[var(--border-hairline-strong)] transition-[border-color] duration-150 space-y-2 group"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-medium flex items-center gap-1.5 bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-hairline)]">
                        {meta.icon}
                        <span>{meta.name}</span>
                      </span>
                      <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                        {formatItemDate(item.publishedAt)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-medium flex items-center gap-1 ${tone.badge}`}
                      >
                        {tone.icon}
                        <span>{item.sentiment}</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] tabular-nums">
                        {item.score}/100
                      </span>
                    </div>
                  </div>

                  <div>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors duration-150 inline-flex items-center gap-1.5 leading-snug"
                    >
                      <span>{item.title}</span>
                      <ExternalLink
                        className="w-3 h-3 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] shrink-0"
                        strokeWidth={1.6}
                      />
                    </a>
                  </div>

                  {item.summary && (
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {item.summary}
                    </p>
                  )}

                  <div className="flex items-center gap-3 pt-1 text-[11px] font-mono text-[var(--text-muted)] flex-wrap tabular-nums">
                    {typeof item.engagement?.upvotes === 'number' && (
                      <span className="flex items-center gap-1">
                        <ThumbsUp className="w-3 h-3" strokeWidth={1.6} />
                        <span>{item.engagement.upvotes} upvotes</span>
                      </span>
                    )}
                    {typeof item.engagement?.comments === 'number' && (
                      <span className="flex items-center gap-1">
                        <MessageCircle className="w-3 h-3" strokeWidth={1.6} />
                        <span>{item.engagement.comments} comments</span>
                      </span>
                    )}
                    {typeof item.engagement?.likes === 'number' && (
                      <span className="flex items-center gap-1">
                        <ThumbsUp className="w-3 h-3" strokeWidth={1.6} />
                        <span>{item.engagement.likes} likes</span>
                      </span>
                    )}
                    {typeof item.engagement?.retweets === 'number' && (
                      <span className="flex items-center gap-1">
                        <Share2 className="w-3 h-3" strokeWidth={1.6} />
                        <span>{item.engagement.retweets} retweets</span>
                      </span>
                    )}
                    {typeof item.engagement?.views === 'number' && (
                      <span className="flex items-center gap-1">
                        <Eye className="w-3 h-3" strokeWidth={1.6} />
                        <span>{item.engagement.views.toLocaleString()} views</span>
                      </span>
                    )}
                    {typeof item.engagement?.probability === 'number' && (
                      <span className="flex items-center gap-1 text-[var(--accent-primary)]">
                        <Percent className="w-3 h-3" strokeWidth={1.6} />
                        <span>{Math.round(item.engagement.probability * 100)}% probability</span>
                      </span>
                    )}
                    {typeof item.engagement?.volumeUsd === 'number' && (
                      <span className="flex items-center gap-1">
                        <DollarSign className="w-3 h-3" strokeWidth={1.6} />
                        <span>${item.engagement.volumeUsd.toLocaleString()} 30D vol</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
