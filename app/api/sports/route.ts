import { NextResponse } from 'next/server';

import { fetchSports } from '@/lib/odds-api';
import { DEFAULT_SPORT_KEYS } from '@/lib/constants';

export async function GET() {
  try {
    const sports = await fetchSports();
    const sorted = [...sports].sort((a, b) => {
      const aScore = DEFAULT_SPORT_KEYS.includes(a.key) ? 1 : 0;
      const bScore = DEFAULT_SPORT_KEYS.includes(b.key) ? 1 : 0;
      if (bScore !== aScore) return bScore - aScore;
      return a.title.localeCompare(b.title);
    });

    return NextResponse.json({ ok: true, sports: sorted });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        sports: [],
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 },
    );
  }
}
