import { NextResponse } from 'next/server';
import { desktopRequest, DEVICE_MESSAGE } from '@/lib/device';
import type { NextRequest } from 'next/server';

export const ADMIN_COOKIE_NAME = 'mactober_admin_session';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname !== '/api/time' && !desktopRequest(request.headers)) {
    const headers = { 'Cache-Control': 'private, no-store' };
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ success: false, error: DEVICE_MESSAGE }, { status: 403, headers });
    }
    return new NextResponse(
      `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1">
       <title>Laptop required</title><style>
       body{color-scheme:light dark;background:Canvas;color:CanvasText;font:1rem/1.6 system-ui;
       margin:0;min-height:100dvh;display:grid;place-items:center;text-align:center}
       main{max-width:23rem;padding:2rem}h1{line-height:1.2}</style>
       <main><h1>Laptop required</h1><p>${DEVICE_MESSAGE}</p></main></html>`,
      { status: 403, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }

  if (pathname.startsWith('/admin') && pathname !== '/admin/login') {
    const sessionCookie = request.cookies.get(ADMIN_COOKIE_NAME)?.value;

    if (!sessionCookie) {
      // Behind nginx, request.url carries the internal host (e.g. localhost:3100),
      // so build the redirect from the public Host/proto that nginx forwards.
      const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
      const proto = request.headers.get('x-forwarded-proto') || request.nextUrl.protocol.replace(':', '');
      const loginUrl = new URL('/admin/login', host ? `${proto}://${host}` : request.url);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/|favicon|tensor-logo).*)'],
};
