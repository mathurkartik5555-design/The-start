import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const { companyName, ticker, question, analysisContext } = await req.json();

    if (!question || typeof question !== 'string') {
      return NextResponse.json({ error: 'Question is required' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'GEMINI_API_KEY is not configured' }, { status: 500 });
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `You are Financialist AI, a specialized research assistant for Indian equities (NSE & BSE).
Company Context: ${companyName} (${ticker})
${analysisContext ? `Context summary: ${JSON.stringify(analysisContext).slice(0, 1500)}` : ''}

User Question: ${question}

Instructions:
1. Search the live web for the freshest, accurate financial filings, quarterly reports, and regulatory announcements in India.
2. Provide a direct, easy English answer with short bullet points.
3. Keep it strictly focused on facts, financial health, management statements, or real-world operations.
4. Avoid generic filler.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.2,
      },
    });

    const answer = response.text || 'Unable to retrieve answer.';
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources: { title: string; uri: string }[] = [];
    groundingChunks.forEach((c: any) => {
      if (c.web?.uri && c.web?.title) {
        sources.push({ title: c.web.title, uri: c.web.uri });
      }
    });

    return NextResponse.json({
      answer,
      sources: sources.slice(0, 5),
    });
  } catch (err: any) {
    console.error('Error in ask route:', err);
    return NextResponse.json({ error: err?.message || 'Failed to answer query' }, { status: 500 });
  }
}
