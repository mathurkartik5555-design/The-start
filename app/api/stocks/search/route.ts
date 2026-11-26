import { NextRequest, NextResponse } from 'next/server';
import { searchEquities } from '@/lib/equity-catalog';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get('q') ?? '';
    const limitParam = searchParams.get('limit');
    const parsedLimit =
      limitParam !== null && limitParam.trim() !== ''
        ? Number(limitParam)
        : undefined;

    const result = await searchEquities(query, parsedLimit);

    return NextResponse.json(result, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Failed to search equity catalog';
    console.error('GET /api/stocks/search error:', err);
    return NextResponse.json(
      {
        items: [],
        source: 'empty' as const,
        totalCatalogSize: 0,
        error: message,
      },
      {
        status: 500,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      }
    );
  }
}
