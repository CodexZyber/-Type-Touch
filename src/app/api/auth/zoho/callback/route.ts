import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  authMode,
  exchangeCode,
  isZohoAccountsServer,
  verifyIdToken,
  zohoConfig,
  ZOHO_FLOW_COOKIE,
  STUDENT_HANDOFF_COOKIE,
} from '@/lib/auth/zoho';
import { setAdminCookie } from '@/lib/auth/admin-auth';
import { EventService } from '@/lib/store/event-store';
import { isStaffEmail, normalizeStudentEmail } from '../../../../../../scripts/student-email.mjs';

export const dynamic = 'force-dynamic';

const sameText = (a: unknown, b: unknown) =>
  typeof a === 'string' && typeof b === 'string' && a.length === b.length &&
  crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(request: Request) {
  const zoho = zohoConfig();
  const query = new URL(request.url).searchParams;
  let flow: { state?: string; nonce?: string; verifier?: string; portal?: string } | null = null;
  try {
    flow = JSON.parse(cookies().get(ZOHO_FLOW_COOKIE)?.value || 'null');
  } catch {
    flow = null;
  }
  const portal = flow?.portal === 'admin' ? 'admin' : 'student';

  // Behind nginx request.url has the internal host, so redirect to the public origin.
  const origin = zoho ? new URL(zoho.redirectUri).origin : new URL(request.url).origin;
  const finish = (path: string) => {
    const response = NextResponse.redirect(new URL(path, origin));
    response.cookies.set(ZOHO_FLOW_COOKIE, '', { path: '/api/auth/zoho', maxAge: 0 }); // single use
    return response;
  };
  const fail = (code: string) =>
    finish(portal === 'admin' ? `/admin/login?error=${code}` : `/contest?signin_error=${code}`);

  if (authMode() !== 'zoho' || !zoho) return fail('not_enabled');
  if (query.get('error')) return fail(query.get('error') === 'access_denied' ? 'cancelled' : 'zoho_error');
  const code = query.get('code');
  if (!flow?.nonce || !flow.verifier || !code || !sameText(flow.state, query.get('state'))) return fail('expired');

  const server = query.get('accounts-server') || zoho.accountsUrl;
  if (!isZohoAccountsServer(server)) return fail('zoho_error');

  let identity;
  try {
    const tokens = await exchangeCode(zoho, server, code, flow.verifier);
    identity = await verifyIdToken(tokens.id_token, { issuer: server, audience: zoho.clientId, nonce: flow.nonce });
  } catch (err: any) {
    console.warn('Zoho sign-in failed:', err?.message);
    return fail('zoho_error');
  }
  if (!identity.emailVerified) return fail('unverified');

  const email = normalizeStudentEmail(identity.email);
  if (!email) return fail('domain');

  if (portal === 'admin') {
    if (!isStaffEmail(email) || !(await EventService.isAdminEmail(email))) return fail('not_admin');
    const response = finish('/admin');
    setAdminCookie(response, email);
    return response;
  }

  const participant = await EventService.signInWithEmail(email, identity.name);
  const response = finish('/contest?signin=zoho');
  // The browser keeps the participant in localStorage; the page claims it with this one-time cookie.
  response.cookies.set(STUDENT_HANDOFF_COOKIE, `${participant.id}.${participant.session_id}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/participants',
    maxAge: 2 * 60,
  });
  return response;
}
