'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { CompanyAnalysis } from '@/lib/types';
import { ThinkingOrb } from 'thinking-orbs';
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
  Flame,
  AlertCircle,
  ThumbsUp,
  MessageCircle,
  Eye,
  Percent,
  DollarSign,
  ShieldAlert,
  Search,
  Filter,
  Layers,
  Clock,
  CheckCircle2,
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
  accentColor: string;
  badgeBg: string;
  badgeBorder: string;
  textColor: string;
  icon: React.ReactNode;
}

const PLATFORM_META: Record<PlatformKey, PlatformMeta> = {
  reddit: {
    key: 'reddit',
    name: 'Reddit Discussions',
    shortName: 'Reddit',
    tagline: 'r/IndianStockMarket & Dalal Street',
    accentColor: '#FF4500',
    badgeBg: 'bg-orange-500/10',
    badgeBorder: 'border-orange-500/20',
    textColor: 'text-orange-400',
    icon: <MessageSquare className="w-4 h-4 text-orange-400" />,
  },
  x: {
    key: 'x',
    name: 'X (FinTwit)',
    shortName: 'X / Twitter',
    tagline: 'Cashtag Mentions & Momentum',
    accentColor: '#38BDF8',
    badgeBg: 'bg-sky-500/10',
    badgeBorder: 'border-sky-500/20',
    textColor: 'text-sky-400',
    icon: <Share2 className="w-4 h-4 text-sky-400" />,
  },
  youtube: {
    key: 'youtube',
    name: 'YouTube Coverage',
    shortName: 'YouTube',
    tagline: 'Equity Deep Dives & Results Reviews',
    accentColor: '#EF4444',
    badgeBg: 'bg-red-500/10',
    badgeBorder: 'border-red-500/20',
    textColor: 'text-red-400',
    icon: <Video className="w-4 h-4 text-red-400" />,
  },
  hackernews: {
    key: 'hackernews',
    name: 'Hacker News',
    shortName: 'Hacker News',
    tagline: 'Developer Architecture & Tech Footprint',
    accentColor: '#F59E0B',
    badgeBg: 'bg-amber-500/10',
    badgeBorder: 'border-amber-500/20',
    textColor: 'text-amber-400',
    icon: <Terminal className="w-4 h-4 text-amber-400" />,
  },
  polymarket: {
    key: 'polymarket',
    name: 'Polymarket Odds',
    shortName: 'Polymarket',
    tagline: 'Prediction Contracts & Macro Outperformance',
    accentColor: '#8B5CF6',
    badgeBg: 'bg-violet-500/10',
    badgeBorder: 'border-violet-500/20',
    textColor: 'text-violet-400',
    icon: <Target className="w-4 h-4 text-violet-400" />,
  },
  web: {
    key: 'web',
    name: 'Financial Press',
    shortName: 'Financial Press',
    tagline: 'Livemint, Moneycontrol & ET Editorial',
    accentColor: '#10B981',
    badgeBg: 'bg-emerald-500/10',
    badgeBorder: 'border-emerald-500/20',
    textColor: 'text-emerald-400',
    icon: <Globe className="w-4 h-4 text-emerald-400" />,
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

  // Automatically fetch /api/sentiment whenever active equity changes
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
            'Accept': 'application/json',
          },
        });

        if (!res.ok) {
          throw new Error(`API error HTTP ${res.status}: ${res.statusText}`);
        }

        const data: SentimentApiResponse = await res.json();
        if (isMounted) {
          if (!data.success && (data as any).error) {
            throw new Error((data as any).error);
          }
          setSentimentState({ requestTicker: ticker.toUpperCase(), data });
        }
      } catch (err: any) {
        if (err.name === 'AbortError' || !isMounted) return;
        console.error('Sentiment fetch error:', err);
        setError(err?.message || 'Failed to fetch sentiment analysis');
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

  // Filter citations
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

  // Helper styles for sentiment badges
  const getSentimentTone = (sentiment: 'Bullish' | 'Bearish' | 'Neutral') => {
    if (sentiment === 'Bullish') {
      return {
        badge: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25',
        text: 'text-emerald-400',
        bg: 'bg-emerald-500',
        icon: <TrendingUp className="w-3.5 h-3.5" />,
      };
    }
    if (sentiment === 'Bearish') {
      return {
        badge: 'bg-rose-500/10 text-rose-400 border border-rose-500/25',
        text: 'text-rose-400',
        bg: 'bg-rose-500',
        icon: <TrendingDown className="w-3.5 h-3.5" />,
      };
    }
    return {
      badge: 'bg-amber-500/10 text-amber-400 border border-amber-500/25',
      text: 'text-amber-400',
      bg: 'bg-amber-500',
      icon: <Minus className="w-3.5 h-3.5" />,
    };
  };

  const getScoreVisuals = (score: number) => {
    if (score > 60) {
      return {
        color: 'text-emerald-400',
        stroke: '#10B981',
        bg: 'bg-emerald-500',
        badge: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
        label: 'Bullish Consensus',
      };
    }
    if (score >= 45) {
      return {
        color: 'text-amber-400',
        stroke: '#F59E0B',
        bg: 'bg-amber-500',
        badge: 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
        label: 'Neutral / Balanced',
      };
    }
    return {
      color: 'text-rose-400',
      stroke: '#F43F5E',
      bg: 'bg-rose-500',
      badge: 'bg-rose-500/10 text-rose-400 border border-rose-500/20',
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
      <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-8 sm:p-12 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-cyan-400">
          <Activity className="w-6 h-6 animate-pulse" />
        </div>
        <div className="max-w-md mx-auto space-y-1.5">
          <h3 className="text-base font-semibold text-zinc-100">
            Awaiting Indian Equity Selection
          </h3>
          <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
            Select an NSE or BSE listed equity from the top terminal search bar to trigger
            continuous sentiment scanning across Reddit, X, YouTube, Hacker News, Polymarket, and the financial press.
          </p>
        </div>
      </div>
    );
  }

  // 2. LOADING STATE (Active Orb Header + Sleek Shimmer Skeletons)
  if ((loading || !error) && !activeData) {
    return (
      <div className="space-y-6">
        {/* Active Multi-Channel Search Status Banner */}
        <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-6 flex flex-col items-center justify-center text-center gap-3">
          <ThinkingOrb
            state="searching"
            size={64}
            theme="dark"
            color="#22d3ee"
            aria-label={`Scanning sentiment across 6 platforms for ${analysis.tickerSymbol}`}
          />
          <div className="space-y-1">
            <p className="text-xs font-mono font-bold uppercase tracking-wider text-cyan-400">
              Scanning 6 Social &amp; Press Channels &bull; {analysis.tickerSymbol}
            </p>
            <p className="text-xs text-zinc-400">
              Aggregating Reddit, X, YouTube, Hacker News, Polymarket &amp; financial press...
            </p>
          </div>
        </div>

        <div className="space-y-6 animate-pulse">
          {/* Executive Scorecard Skeleton */}
          <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800/40">
              <div className="h-4 w-48 bg-zinc-800 rounded" />
              <div className="h-4 w-24 bg-zinc-800 rounded" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-4 flex items-center gap-4">
                <div className="w-24 h-24 rounded-full bg-zinc-800/70" />
                <div className="space-y-2 flex-1">
                  <div className="h-6 w-20 bg-zinc-800 rounded" />
                  <div className="h-3 w-32 bg-zinc-800/60 rounded" />
                </div>
              </div>
              <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="h-16 bg-zinc-800/50 rounded-lg" />
                <div className="h-16 bg-zinc-800/50 rounded-lg" />
                <div className="h-16 bg-zinc-800/50 rounded-lg" />
              </div>
            </div>
          </div>

          {/* 6-Platform Grid Skeleton */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-44 rounded-xl bg-[#121217] border border-zinc-800/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="h-4 w-28 bg-zinc-800 rounded" />
                  <div className="h-4 w-12 bg-zinc-800 rounded" />
                </div>
                <div className="h-2 w-full bg-zinc-800 rounded" />
                <div className="h-12 bg-zinc-800/40 rounded-lg" />
              </div>
            ))}
          </div>

          {/* Clusters Skeleton */}
          <div className="h-36 rounded-xl bg-[#121217] border border-zinc-800/60 p-4" />
        </div>
      </div>
    );
  }

  // 3. ERROR STATE (with Retry)
  if (error && !activeData) {
    return (
      <div className="rounded-xl bg-[#121217] border border-rose-500/30 p-6 sm:p-8 space-y-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-rose-300">
              Sentiment Analysis Stream Error
            </h3>
            <p className="text-xs text-zinc-400">
              {error}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setRefreshTrigger((c) => c + 1)}
          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 transition-colors flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry Sentiment Query</span>
        </button>
      </div>
    );
  }

  const overallScore = activeData?.overallScore ?? 68;
  const netSentiment = activeData?.netSentiment ?? 'Bullish';
  const signalCount = activeData?.signalCount ?? 42;
  const scoreVisuals = getScoreVisuals(overallScore);
  const netTone = getSentimentTone(netSentiment);

  // SVG Gauge calculations (semi-radial gauge arc)
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (overallScore / 100) * circumference;

  return (
    <div className="space-y-6">
      {/* 1. EXECUTIVE SENTIMENT SCORECARD & 30-DAY RADAR GAUGE */}
      <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-6 shadow-xl relative overflow-hidden">
        {/* Subtle background glow */}
        <div 
          className="absolute -right-20 -top-20 w-64 h-64 rounded-full blur-3xl opacity-10 pointer-events-none"
          style={{ backgroundColor: scoreVisuals.stroke }}
        />

        {/* Header row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-zinc-800/60 gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20">
              <Activity className="w-4 h-4 text-cyan-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                  30-Day Multi-Platform Social Intelligence
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-zinc-800/80 text-zinc-400 border border-zinc-700/60">
                  {analysis.tickerSymbol}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Audited sentiment across 6 social, video, community, prediction, and editorial channels
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* 30-Day Radar badge */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono bg-zinc-900 border border-zinc-800 text-zinc-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>30-Day Signal Radar</span>
            </div>

            {/* Manual refresh button */}
            <button
              type="button"
              onClick={() => setRefreshTrigger((c) => c + 1)}
              disabled={loading}
              title="Refresh sentiment scan"
              className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-400 hover:text-zinc-200 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
            </button>
          </div>
        </div>

        {/* Scorecard Body: Gauge + Metric Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-5">
          {/* Circular SVG Gauge */}
          <div className="lg:col-span-5 flex items-center gap-5 sm:gap-6">
            <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
              <svg className="w-28 h-28 transform -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  stroke="#27272a"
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
                  className="transition-all duration-1000 ease-out"
                />
              </svg>
              {/* Centered Score */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className={`text-2xl font-bold font-mono tracking-tight ${scoreVisuals.color}`}>
                  {overallScore}
                </span>
                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
                  / 100
                </span>
              </div>
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold font-sans flex items-center gap-1.5 ${netTone.badge}`}>
                  {netTone.icon}
                  <span>{netSentiment}</span>
                </span>
              </div>
              <h4 className="text-sm font-semibold text-zinc-100 truncate">
                Composite Sentiment Index
              </h4>
              <p className="text-xs text-zinc-400">
                {scoreVisuals.label} across retail &amp; institutional discussions.
              </p>
            </div>
          </div>

          {/* Key Counter Badges Grid */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3">
            {/* Total Signal Volume */}
            <div className="p-3 rounded-lg bg-zinc-900/70 border border-zinc-800/80 space-y-1">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[10px] font-mono uppercase tracking-wider">Signals Indexed</span>
                <Activity className="w-3.5 h-3.5 text-cyan-400" />
              </div>
              <div className="text-lg font-bold font-mono text-zinc-100">
                {signalCount}
              </div>
              <div className="text-[10px] text-zinc-400 truncate">
                Across 6 platforms
              </div>
            </div>

            {/* Active Sentiment Polarity */}
            <div className="p-3 rounded-lg bg-zinc-900/70 border border-zinc-800/80 space-y-1">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[10px] font-mono uppercase tracking-wider">Net Tone</span>
                <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="text-lg font-bold font-mono text-emerald-400">
                {netSentiment}
              </div>
              <div className="text-[10px] text-zinc-400 truncate">
                Weighted composite
              </div>
            </div>

            {/* Lookback Horizon */}
            <div className="p-3 rounded-lg bg-zinc-900/70 border border-zinc-800/80 space-y-1 col-span-2 sm:col-span-1">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[10px] font-mono uppercase tracking-wider">Window</span>
                <Clock className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <div className="text-lg font-bold font-mono text-zinc-100">
                30 Days
              </div>
              <div className="text-[10px] text-zinc-400 truncate">
                Rolling lookback
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. 6-PLATFORM DEDICATED BREAKDOWN GRID */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Channel Breakdown (6 Platforms)
            </span>
          </div>
          <span className="text-[11px] font-mono text-zinc-400">
            Real-Time Platform Synthesis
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
                className="rounded-xl bg-[#121217] border border-zinc-800/60 hover:border-zinc-700/80 p-4.5 flex flex-col justify-between space-y-3 transition-all duration-200 group"
              >
                {/* Header */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className={`p-1.5 rounded-lg ${meta.badgeBg} ${meta.badgeBorder} border`}>
                        {meta.icon}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-zinc-200 group-hover:text-white transition-colors">
                          {meta.name}
                        </h4>
                        <p className="text-[10px] text-zinc-400">
                          {meta.tagline}
                        </p>
                      </div>
                    </div>

                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${tone.badge}`}>
                      {sentiment}
                    </span>
                  </div>

                  {/* Progress Bar & Score */}
                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-zinc-400">Channel Score</span>
                      <span className={`font-bold ${tone.text}`}>{score}/100</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-zinc-800/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${tone.bg} transition-all duration-700`}
                        style={{ width: `${Math.min(100, Math.max(8, score))}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Highlight snippet or sample post */}
                <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/40 space-y-1 text-xs">
                  <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                    <span>{count} {count === 1 ? 'signal' : 'signals'}</span>
                    {typeof topItem?.engagement?.upvotes === 'number' && (
                      <span className="flex items-center gap-1">
                        <ThumbsUp className="w-3 h-3 text-zinc-400" />
                        <span>{topItem.engagement.upvotes}</span>
                      </span>
                    )}
                    {typeof topItem?.engagement?.likes === 'number' && (
                      <span className="flex items-center gap-1">
                        <ThumbsUp className="w-3 h-3 text-zinc-400" />
                        <span>{topItem.engagement.likes}</span>
                      </span>
                    )}
                    {typeof topItem?.engagement?.views === 'number' && (
                      <span className="flex items-center gap-1">
                        <Eye className="w-3 h-3 text-zinc-400" />
                        <span>{topItem.engagement.views.toLocaleString()}</span>
                      </span>
                    )}
                    {typeof topItem?.engagement?.probability === 'number' && (
                      <span className="flex items-center gap-1 text-violet-400">
                        <Percent className="w-3 h-3" />
                        <span>{Math.round(topItem.engagement.probability * 100)}%</span>
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-300 line-clamp-2 leading-snug">
                    {topItem?.summary || topItem?.title || 'Continuous monitoring active.'}
                  </p>
                </div>

                {/* Filter jump action */}
                <button
                  type="button"
                  onClick={() => {
                    setActivePlatformFilter(platformKey);
                    const el = document.getElementById('sentiment-citations-feed');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="w-full py-1 text-center text-[10px] font-mono font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40 rounded transition-colors flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>View channel citations ({count})</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. THEMATIC NARRATIVE CLUSTERS (Bullish Catalysts vs. Bearish Risks) */}
      {activeData?.clusters && activeData.clusters.length > 0 && (
        <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800/40">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                Thematic Narrative Clusters &amp; Catalysts
              </span>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              Cross-Platform Synthesis
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {activeData.clusters.map((cluster, idx) => {
              const clusterTone = getSentimentTone(cluster.sentiment || 'Bullish');
              return (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800/60 hover:border-zinc-700/80 transition-all flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${clusterTone.badge}`}>
                        {cluster.sentiment || 'Consensus'}
                      </span>
                      {cluster.engagementTotal > 0 && (
                        <span className="text-[10px] font-mono text-zinc-400">
                          {cluster.engagementTotal} engagements
                        </span>
                      )}
                    </div>
                    <h5 className="text-xs font-bold text-zinc-100 leading-snug">
                      {cluster.title}
                    </h5>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      {cluster.summary}
                    </p>
                  </div>

                  {/* Sources tag list */}
                  <div className="pt-2 border-t border-zinc-800/40 flex items-center gap-1.5 flex-wrap">
                    <span className="text-[9px] font-mono uppercase text-zinc-400">Sources:</span>
                    {(cluster.sources || []).map((srcKey, sIdx) => {
                      const pMeta = PLATFORM_META[srcKey as PlatformKey];
                      return (
                        <span
                          key={sIdx}
                          className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-zinc-800 text-zinc-300"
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

      {/* 4. INTERACTIVE EVIDENCE & CITATION FEED */}
      <div id="sentiment-citations-feed" className="rounded-xl bg-[#121217] border border-zinc-800/60 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-zinc-800/40 gap-3">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Interactive Evidence &amp; Citation Feed
            </span>
          </div>

          {/* Search within citations */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter citations by keyword..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-1 text-xs text-zinc-200 placeholder-zinc-400 focus:outline-none focus:border-zinc-700"
            />
          </div>
        </div>

        {/* Platform Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setActivePlatformFilter('all')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              activePlatformFilter === 'all'
                ? 'bg-zinc-800 text-white border border-zinc-700'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40 border border-transparent'
            }`}
          >
            All Signals ({activeData?.items?.length || 0})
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
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                  isActive
                    ? 'bg-zinc-800 text-white border border-zinc-700'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40 border border-transparent'
                }`}
              >
                <span>{meta.shortName}</span>
                <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-zinc-900 text-zinc-400">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Citation Items List */}
        {filteredItems.length === 0 ? (
          <div className="py-8 text-center space-y-2 text-zinc-400">
            <p className="text-xs sm:text-sm">
              No citation items found matching your current filter criteria.
            </p>
            <button
              type="button"
              onClick={() => {
                setActivePlatformFilter('all');
                setSearchQuery('');
              }}
              className="text-xs text-cyan-400 hover:underline"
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
                  className="p-3.5 rounded-lg bg-zinc-900/60 border border-zinc-800/60 hover:border-zinc-700/80 transition-all space-y-2 group"
                >
                  {/* Top line: Platform badge, published time, sentiment pill */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium flex items-center gap-1.5 ${meta.badgeBg} ${meta.textColor} ${meta.badgeBorder} border`}>
                        {meta.icon}
                        <span>{meta.name}</span>
                      </span>
                      <span className="text-[10px] font-mono text-zinc-400">
                        {formatItemDate(item.publishedAt)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold flex items-center gap-1 ${tone.badge}`}>
                        {tone.icon}
                        <span>{item.sentiment}</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-zinc-800 text-zinc-300">
                        {item.score}/100
                      </span>
                    </div>
                  </div>

                  {/* Title with link */}
                  <div>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs sm:text-sm font-semibold text-zinc-100 group-hover:text-cyan-300 transition-colors inline-flex items-center gap-1.5 leading-snug"
                    >
                      <span>{item.title}</span>
                      <ExternalLink className="w-3 h-3 text-zinc-400 group-hover:text-cyan-400 shrink-0" />
                    </a>
                  </div>

                  {/* Summary / Excerpt */}
                  {item.summary && (
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      {item.summary}
                    </p>
                  )}

                  {/* Engagement Footer */}
                  <div className="flex items-center gap-3 pt-1 text-[10px] font-mono text-zinc-400 flex-wrap">
                    {typeof item.engagement?.upvotes === 'number' && (
                      <span className="flex items-center gap-1">
                        <ThumbsUp className="w-3 h-3 text-zinc-400" />
                        <span>{item.engagement.upvotes} upvotes</span>
                      </span>
                    )}
                    {typeof item.engagement?.comments === 'number' && (
                      <span className="flex items-center gap-1">
                        <MessageCircle className="w-3 h-3 text-zinc-400" />
                        <span>{item.engagement.comments} comments</span>
                      </span>
                    )}
                    {typeof item.engagement?.likes === 'number' && (
                      <span className="flex items-center gap-1">
                        <ThumbsUp className="w-3 h-3 text-zinc-400" />
                        <span>{item.engagement.likes} likes</span>
                      </span>
                    )}
                    {typeof item.engagement?.retweets === 'number' && (
                      <span className="flex items-center gap-1">
                        <Share2 className="w-3 h-3 text-zinc-400" />
                        <span>{item.engagement.retweets} retweets</span>
                      </span>
                    )}
                    {typeof item.engagement?.views === 'number' && (
                      <span className="flex items-center gap-1">
                        <Eye className="w-3 h-3 text-zinc-400" />
                        <span>{item.engagement.views.toLocaleString()} views</span>
                      </span>
                    )}
                    {typeof item.engagement?.probability === 'number' && (
                      <span className="flex items-center gap-1 text-violet-400">
                        <Percent className="w-3 h-3" />
                        <span>{Math.round(item.engagement.probability * 100)}% probability</span>
                      </span>
                    )}
                    {typeof item.engagement?.volumeUsd === 'number' && (
                      <span className="flex items-center gap-1 text-zinc-400">
                        <DollarSign className="w-3 h-3" />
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
