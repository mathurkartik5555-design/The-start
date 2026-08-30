import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

const apiKey = process.env.GEMINI_API_KEY;

export async function POST(req: NextRequest) {
  try {
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is not configured in server environment' },
        { status: 500 }
      );
    }

    const { question, companyContext } = await req.json();

    if (!question || typeof question !== 'string') {
      return NextResponse.json({ error: 'Question is required' }, { status: 400 });
    }

    const ai = new GoogleGenAI({ apiKey });

    const systemPrompt = `You are Financialist AI Copilot, an institutional equity analyst specializing in Indian listed equities on NSE & BSE.
Answer the user's research question concisely, factually, and using standard Indian financial terminology (₹ Cr, ₹ Lakh, ROCE, FCF, promoters).
Context for the current company analysis is provided below:

${companyContext ? JSON.stringify(companyContext) : 'No company context provided.'}
`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\nQuestion: ${question}` }] }],
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.2,
      },
    });

    return NextResponse.json({
      success: true,
      answer: response.text || 'Unable to generate answer at this time.',
    });
  } catch (err: any) {
    console.error('Ask API error:', err);
    return NextResponse.json({ error: err.message || 'Failed to answer question' }, { status: 500 });
  }
}
