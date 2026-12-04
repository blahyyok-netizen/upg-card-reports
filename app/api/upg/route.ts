import { NextRequest, NextResponse } from 'next/server';
import { getResource, isConfigured } from '@/lib/upg/client';
import { demoRows } from '@/lib/mock';
import { requireApiSession } from '@/lib/api-auth';
import { currentPeriod, validatePeriod } from '@/lib/dates';
import { filterDemoRows } from '@/lib/report-view';
import type { Resource } from '@/lib/upg/types';

const RESOURCES: Resource[] = ['balance', 'cards', 'card-history', 'coupons', 'coupons-history'];
const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(req: NextRequest) {
  const unauthorized = requireApiSession(req);
  if (unauthorized) return unauthorized;
  const { searchParams } = req.nextUrl;
  const resource = searchParams.get('resource') as Resource | null;
  if (!resource || !RESOURCES.includes(resource)) {
    return NextResponse.json({ error: 'Unknown resource' }, { status: 400, headers: NO_STORE });
  }

  const isHistory = resource === 'card-history' || resource === 'coupons-history';
  const fallback = currentPeriod();
  const from = searchParams.get('date_from') ?? fallback.from;
  const to = searchParams.get('date_to') ?? fallback.to;
  if (isHistory) {
    const period = validatePeriod(from, to);
    if (!period.ok) return NextResponse.json({ error: period.error }, { status: 400, headers: NO_STORE });
  }

  if (!isConfigured()) {
    return NextResponse.json(
      { data: isHistory ? filterDemoRows(demoRows(resource), from, to, resource === 'card-history' ? 'transaction_date' : 'date') : demoRows(resource), demo: true },
      { headers: NO_STORE },
    );
  }
  try {
    const force = searchParams.get('refresh') === '1';
    const { data, cached } = await getResource<Record<string, unknown>>(resource, from, to, { force });
    return NextResponse.json({ data, cached }, { headers: NO_STORE });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'UPG error';
    return NextResponse.json({ error: message }, { status: 502, headers: NO_STORE });
  }
}
