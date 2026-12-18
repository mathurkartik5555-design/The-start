import { NextResponse } from 'next/server';
import { fetchIndiaMacroData } from '@/lib/macro-data';

export async function GET() {
  const macro = await fetchIndiaMacroData(4500);
  return NextResponse.json(macro, {
    status: 200,
    headers: {
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200',
    },
  });
}
