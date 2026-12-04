import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

export async function POST(_req: NextRequest) {
  void _req;
  return NextResponse.json({ ok: true });
}
