import { NextRequest, NextResponse } from 'next/server';
import { getResource, isConfigured } from '@/lib/upg/client';
import { demoRows } from '@/lib/mock';
import { requireApiSession } from '@/lib/api-auth';
import { currentPeriod, validatePeriod } from '@/lib/dates';
import { buildPdfHtml } from '@/lib/export-report';
import type { CardHistoryRow } from '@/lib/upg/types';

export async function GET(req: NextRequest) {
  const unauthorized = requireApiSession(req);
  if (unauthorized) return unauthorized;
  const { searchParams } = req.nextUrl;
  const fallback = currentPeriod();
  const from = searchParams.get('date_from') ?? fallback.from;
  const to = searchParams.get('date_to') ?? fallback.to;
  const period = validatePeriod(from, to);
  if (!period.ok) return NextResponse.json({ error: period.error }, { status: 400 });

  let rows: CardHistoryRow[];
  try {
    rows = isConfigured()
      ? (await getResource<CardHistoryRow>('card-history', period.from, period.to)).data
      : (demoRows('card-history') as unknown as CardHistoryRow[]).filter(
        (row) => row.transaction_date >= period.from && row.transaction_date <= period.to,
      );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'UPG error';
    return NextResponse.json({ error: message }, { status: 502 });
  }

  let html: string;
  try {
    html = buildPdfHtml(rows, period.from, period.to);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Report generation error';
    return NextResponse.json({ error: message }, { status: 502 });
  }
  return new NextResponse(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
