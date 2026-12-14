import { NextResponse } from 'next/server';
import { authMode, authorizeUrl, randomToken, zohoConfig, ZOHO_FLOW_COOKIE } from '@/lib/auth/zoho';

export const dynamic = 'force-dynamic';

/** Starts Zoho sign-in. `?portal=admin` signs a host into /admin; otherwise a student into the contest. */
export async function GET(request: Request) {
  const zoho = zohoConfig();
  if (authMode() !== 'zoho' || !zoho) {
    return NextResponse.json({ success: false, error: 'Zoho sign-in is not enabled.' }, { status: 404 });
  }
  const portal = new URL(request.url).searchParams.get('portal') === 'admin' ? 'admin' : 'student';
  const flow = { state: randomToken(), nonce: randomToken(), verifier: randomToken(), portal };

  const response = NextResponse.redirect(authorizeUrl(zoho, flow.state, flow.nonce, flow.verifier));
  response.cookies.set(ZOHO_FLOW_COOKIE, JSON.stringify(flow), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax', // sent on Zoho's top-level redirect back to the callback
    path: '/api/auth/zoho',
    maxAge: 10 * 60,
  });
  return response;
}
