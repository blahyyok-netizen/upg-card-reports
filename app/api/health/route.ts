import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const upgConfigured = Boolean(process.env.UPG_LOGIN && process.env.UPG_PASSWORD);
  return NextResponse.json(
    {
      ok: true,
      upgConfigured,
      mode: upgConfigured ? 'live' : 'demo',
      auth: 'disabled',
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
