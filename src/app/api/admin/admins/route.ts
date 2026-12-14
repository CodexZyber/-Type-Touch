import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin-auth';
import { EventService } from '@/lib/store/event-store';
import { isStaffEmail } from '../../../../../scripts/student-email.mjs';

export const dynamic = 'force-dynamic';

const EMAIL_RE = /^[^\s@]+@[^\s@]+$/;

/** Host emails allowed into /admin with Zoho sign-in. */
export async function GET(request: Request) {
  const auth = await requireAdminSession(request);
  if (!auth.authorized) return auth.response;
  return NextResponse.json({ success: true, admins: await EventService.listAdminEmails() });
}

/** `{email}` adds a host, `{email, remove: true}` removes one (never yourself). */
export async function POST(request: Request) {
  const auth = await requireAdminSession(request);
  if (!auth.authorized) return auth.response;

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return NextResponse.json({ success: false, error: 'Enter a valid email.' }, { status: 400 });
  }

  if (body?.remove === true) {
    if (email === auth.session.username.toLowerCase()) {
      return NextResponse.json({ success: false, error: 'You cannot remove yourself.' }, { status: 400 });
    }
    await EventService.removeAdminEmail(email);
  } else {
    if (!isStaffEmail(email)) {
      return NextResponse.json(
        { success: false, error: 'Hosts need a tensorschool.com or algouniversity.com email. Student accounts cannot be hosts.' },
        { status: 400 }
      );
    }
    await EventService.addAdminEmail(email, auth.session.username);
  }
  return NextResponse.json({ success: true, admins: await EventService.listAdminEmails() });
}
