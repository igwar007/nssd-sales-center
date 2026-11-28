import { NextRequest, NextResponse } from 'next/server';
import { loadCityDashboardData } from '@/lib/sheetsService';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const cluster = searchParams.get('cluster') || 'ЦЕНТР';
    const city = searchParams.get('city') || 'Москва';
    const payload = await loadCityDashboardData(cluster, city);

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
        'Pragma': 'no-cache',
        'Expires': '0',
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Ошибка сервера';
    return NextResponse.json(
      { ok: false, error: message },
      {
        status: 500,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        },
      }
    );
  }
}
