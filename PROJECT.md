# Financialist Architecture & Engineering Specification

Financialist is an institutional equity intelligence platform dedicated to NSE & BSE listed equities.

## System Design
- **Frontend Architecture**: Next.js 15 (App Router), React 19, Tailwind CSS v4, Lucide Icons.
- **AI Core**: Gemini 2.5 Flash with Real-Time Google Search Grounding.
- **Data Engineering**: Direct NSE/BSE ticker resolver and real-time LTP quote pipeline.
- **Resilience Engine**: `jsonrepair` based auto-healing parser preventing LLM JSON truncation anomalies.
