import { NextResponse } from 'next/server';

export function middleware() {
  return NextResponse.next();
}

export const config = {
  matcher: ['/reports/:path*', '/settings/:path*', '/api/upg/:path*', '/api/export/:path*', '/api/settings/:path*'],
};
