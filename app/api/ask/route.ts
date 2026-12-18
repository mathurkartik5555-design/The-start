import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { isTransientGeminiError } from '@/lib/analyze-resilience';

const ASK_MODEL_CHAIN = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
] as const;

interface GroundingSource {
  title: string;
  uri: string;
}

function buildOfficialFilingSources(
  companyName: string,
  ticker: string,
  ctx: Record<string, any> | undefined
): GroundingSource[] {
  const cleanTicker = String(ticker || '').replace(/\.(NS|BO)$/i, '').trim().toUpperCase();
  const sources: GroundingSource[] = [];
  const seen = new Set<string>();

  const pushUnique = (title: string, uri: string) => {
    if (!uri || seen.has(uri)) return;
    seen.add(uri);
    sources.push({ title, uri });
  };

  if (Array.isArray(ctx?.sources)) {
    for (const src of ctx.sources) {
      if (src?.title && typeof src?.uri === 'string' && src.uri.startsWith('http')) {
        pushUnique(String(src.title), src.uri);
      }
    }
  }

  if (cleanTicker) {
    pushUnique(
      `Screener.in — ${companyName || cleanTicker}`,
      `https://www.screener.in/company/${encodeURIComponent(cleanTicker)}/`
    );
    if (/^\d{6}$/.test(cleanTicker)) {
      pushUnique(
        `BSE India Filings — ${cleanTicker}`,
        `https://www.bseindia.com/stock-share-price/x/y/${encodeURIComponent(cleanTicker)}/`
      );
    } else {
      pushUnique(
        `NSE India Quote — ${cleanTicker}`,
        `https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(cleanTicker)}`
      );
    }
  }

  return sources.slice(0, 5);
}

function synthesizeGroundedAnswer(params: {
  companyName: string;
  ticker: string;
  question: string;
  analysisContext?: Record<string, any>;
}): { answer: string; sources: GroundingSource[] } {
  const { companyName, ticker, question, analysisContext } = params;
  const ctx = analysisContext && typeof analysisContext === 'object' ? analysisContext : {};
  const label = companyName ? `${companyName} (${ticker || 'NSE/BSE'})` : ticker || 'Selected Equity';
  const qLower = question.toLowerCase();

  const bullets: string[] = [];
  const s1 = ctx.section1 || {};
  const s2 = ctx.section2 || {};
  const km = s2.keyMetrics || {};
  const s3 = ctx.section3 || {};
  const s4 = ctx.section4 || {};
  const s5 = ctx.section5 || {};
  const s6 = ctx.section6 || {};

  const wantsFinancials = /rev|sales|profit|pat|margin|ebitda|pe|pb|debt|roce|roe|cash|val/i.test(qLower);
  const wantsRisk = /risk|weak|headwind|debt|threat|challenge|downside/i.test(qLower);
  const wantsOutlook = /outlook|guid|capex|growth|vision|future|expand/i.test(qLower);
  const wantsPeers = /peer|compet|moat|rival|strength|market share/i.test(qLower);

  if (km.revenueLatest || km.netProfitPAT || km.ebitdaMargin) {
    bullets.push(
      `- **Financial Snapshot**: Latest Revenue is ${km.revenueLatest || 'N/A'} (${km.revenueGrowthYoY || 'N/A'} YoY), Operating Margin is ${km.ebitdaMargin || 'N/A'}, and Net Profit (PAT) is ${km.netProfitPAT || 'N/A'} (${km.patGrowthYoY || 'N/A'} YoY).`
    );
  }

  if (wantsFinancials || bullets.length === 0) {
    if (km.roce || km.roe || km.peRatio || km.debtToEquity) {
      bullets.push(
        `- **Valuation & Solvency**: P/E stands at ${km.peRatio || 'N/A'}, P/B at ${km.pbRatio || 'N/A'}, ROCE at ${km.roce || 'N/A'}, ROE at ${km.roe || 'N/A'}, and Debt/Equity at ${km.debtToEquity || 'N/A'}.`
      );
    }
  }

  if (Array.isArray(s1.whatDoesCompanyDo) && s1.whatDoesCompanyDo.length > 0) {
    bullets.push(`- **Core Operations**: ${s1.whatDoesCompanyDo[0]}`);
  }

  if (Array.isArray(s1.revenueMix) && s1.revenueMix.length > 0) {
    const mixStr = s1.revenueMix
      .slice(0, 4)
      .map((m: any) => `${m.segment || 'Segment'} (${m.percentage ?? 'N/A'}%)`)
      .join(', ');
    bullets.push(`- **Revenue Drivers**: ${mixStr}.`);
  }

  if ((wantsPeers || !wantsRisk) && Array.isArray(s4.strengths) && s4.strengths.length > 0) {
    const firstMoat = s4.strengths[0];
    bullets.push(
      `- **Primary Competitive Moat (${firstMoat.title || 'Strength'})**: ${firstMoat.bulletPoints?.[0] || 'Disclosed in filing summary.'}`
    );
  }

  if (wantsPeers && Array.isArray(s6.directPeersNSEBSE) && s6.directPeersNSEBSE.length > 0) {
    const peerStr = s6.directPeersNSEBSE
      .slice(0, 3)
      .map((p: any) => `${p.peerName} (${p.peerTicker})`)
      .join(', ');
    bullets.push(`- **Benchmarked NSE/BSE Peers**: ${peerStr}.`);
  }

  if (wantsRisk && Array.isArray(s5.weaknesses) && s5.weaknesses.length > 0) {
    const firstRisk = s5.weaknesses[0];
    bullets.push(
      `- **Key Risk Factor (${firstRisk.title || 'Risk'})**: ${firstRisk.bulletPoints?.[0] || 'Monitor margin and sector cyclicality.'}`
    );
  }

  if (wantsOutlook && Array.isArray(s3.growthGuidance) && s3.growthGuidance.length > 0) {
    bullets.push(`- **Outlook & Guidance**: ${s3.growthGuidance[0]}`);
  }

  if (Array.isArray(s2.financialHealthBullets) && s2.financialHealthBullets.length > 0 && bullets.length < 4) {
    bullets.push(`- **Balance Sheet & Cash Flow**: ${s2.financialHealthBullets[0]}`);
  }

  if (bullets.length === 0) {
    bullets.push(
      `- **Filing Coverage**: Dossier context for ${label} is loaded; refer to the primary Screener.in and exchange filing links below for line-item verification.`
    );
  }

  const answer = `Grounded filing summary for **${label}** regarding *"${question}"*:\n\n${bullets.join('\n')}`;
  const sources = buildOfficialFilingSources(companyName, ticker, ctx);
  return { answer, sources };
}

export async function POST(req: NextRequest) {
  let body: any = null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
  }

  const { companyName, ticker, question, analysisContext } = body ?? {};

  if (!question || typeof question !== 'string' || !question.trim()) {
    return NextResponse.json({ error: 'Question is required' }, { status: 400 });
  }

  const cleanCompany = typeof companyName === 'string' && companyName.trim() ? companyName.trim() : 'Indian Listed Equity';
  const cleanTicker = typeof ticker === 'string' && ticker.trim() ? ticker.trim() : '';
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    const fallback = synthesizeGroundedAnswer({
      companyName: cleanCompany,
      ticker: cleanTicker,
      question: question.trim(),
      analysisContext,
    });
    return NextResponse.json(fallback, { status: 200 });
  }

  const ai = new GoogleGenAI({ apiKey });
  const prompt = `You are Financialist AI, a specialized research assistant for Indian equities (NSE & BSE).
Company Context: ${cleanCompany} (${cleanTicker})
${analysisContext ? `Context summary: ${JSON.stringify(analysisContext).slice(0, 2200)}` : ''}

User Question: ${question.trim()}

Instructions:
1. Search the live web for the freshest, accurate financial filings, quarterly reports, and regulatory announcements in India.
2. Provide a direct, easy English answer with short bullet points.
3. Keep it strictly focused on facts, financial health, management statements, or real-world operations.
4. Avoid generic filler.`;

  for (let i = 0; i < ASK_MODEL_CHAIN.length; i++) {
    const model = ASK_MODEL_CHAIN[i];
    for (const useTools of [true, false]) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: useTools
            ? { tools: [{ googleSearch: {} }], temperature: 0.2 }
            : { temperature: 0.2 },
        });

        const answer = response.text?.trim();
        if (!answer) {
          throw new Error(`Empty response from ${model}`);
        }

        const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const sources: GroundingSource[] = [];
        const seen = new Set<string>();
        groundingChunks.forEach((c: any) => {
          if (c.web?.uri && c.web?.title && !seen.has(c.web.uri)) {
            seen.add(c.web.uri);
            sources.push({ title: c.web.title, uri: c.web.uri });
          }
        });

        const fallbackSources =
          sources.length > 0
            ? sources.slice(0, 5)
            : buildOfficialFilingSources(cleanCompany, cleanTicker, analysisContext);

        return NextResponse.json({
          answer,
          sources: fallbackSources,
        });
      } catch (err: any) {
        const isTransient = isTransientGeminiError(err);
        if (useTools && !isTransient) {
          // Retry once without googleSearch tool on this model
          continue;
        }
        if (isTransient) {
          await new Promise((r) => setTimeout(r, 250 * (i + 1)));
          break; // Advance to next candidate model
        }
        break;
      }
    }
  }

  // All Gemini models failed or quota-exhausted (429/503): return grounded synthesis from dossier context
  const fallback = synthesizeGroundedAnswer({
    companyName: cleanCompany,
    ticker: cleanTicker,
    question: question.trim(),
    analysisContext,
  });
  return NextResponse.json(fallback, { status: 200 });
}
