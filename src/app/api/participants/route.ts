import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { authMode, STUDENT_HANDOFF_COOKIE } from '@/lib/auth/zoho';
import { normalizeStudentEmail, SCHOOL_EMAIL_MESSAGE } from '../../../../scripts/student-email.mjs';
import { EventService, inRoundWindow } from '@/lib/store/event-store';
import { requireAdminSession } from '@/lib/auth/admin-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const eventId = searchParams.get('eventId');
    const participantId = searchParams.get('participantId');

    // Public route: Individual participant querying their own attempts & remaining quota.
    // The participant record (with its session id) only goes back to the session that owns it;
    // participant ids are public on the leaderboard.
    if (participantId) {
      const includeArchive = searchParams.get('history') === 'all';
      if (includeArchive) {
        const auth = await requireAdminSession(request);
        if (!auth.authorized) return auth.response;
      }
      const sessionId = searchParams.get('sessionId');
      const found = await EventService.getParticipant(participantId);
      const participant = found && sessionId && found.session_id === sessionId ? found : null;
      const event = await EventService.getActiveEvent();
      const attempts = await EventService.getParticipantAttempts(participantId, includeArchive);
      const maxAttempts = event.max_attempts;
      const round = searchParams.get('round');
      if (round === 'QUALIFIER' || round === 'FINAL') {
        const attemptsCount = attempts.filter(a => a.round === round && inRoundWindow(event, round, a)).length;
        return NextResponse.json({ success: true, attemptsCount });
      }
      const attemptsCount = attempts.length;
      const attemptsRemaining = maxAttempts !== null ? Math.max(0, maxAttempts - attemptsCount) : null;
      return NextResponse.json({
        success: true,
        // null when the server doesn't know this id (e.g. stale browser storage)
        participant,
        attempts: participant || includeArchive ? attempts : attempts.filter(a => a.outcome === 'SCORED'),
        leaderboardVersion: event.leaderboard_version,
        attemptsCount,
        maxAttempts,
        attemptsRemaining,
      });
    }

    // Administrative route: Full participant list export/view requires admin session
    const auth = await requireAdminSession(request);
    if (!auth.authorized) {
      return auth.response;
    }

    const event = await EventService.getActiveEvent();
    const targetEventId = eventId || event.id;
    const participants = await EventService.getAllParticipants(targetEventId);

    return NextResponse.json({ success: true, participants });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch participants' },
      { status: 500 }
    );
  }
}

/**
 * Student sign-in. Password mode (dev): only students the host created (scripts/students-add.mjs).
 * Zoho mode: sign-in happens at /api/auth/zoho/*; `{action: 'claim'}` picks up the result.
 * `{action: 'logout', participantId, sessionId}` signs out.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);

    if (body?.action === 'logout') {
      if (typeof body.participantId === 'string' && typeof body.sessionId === 'string') {
        await EventService.logoutStudent(body.participantId, body.sessionId);
      }
      return NextResponse.json({ success: true });
    }

    // After Zoho sign-in: hand the participant (with its session id) to the page once.
    if (body?.action === 'claim') {
      const [participantId, sessionId] = (cookies().get(STUDENT_HANDOFF_COOKIE)?.value || '').split('.');
      cookies().set(STUDENT_HANDOFF_COOKIE, '', { path: '/api/participants', maxAge: 0 });
      const found = participantId ? await EventService.getParticipant(participantId) : null;
      const participant = found && sessionId && found.session_id === sessionId ? found : null;
      return NextResponse.json({ success: Boolean(participant), participant });
    }

    if (authMode() === 'zoho') {
      return NextResponse.json({ success: false, error: 'Sign in with Zoho.' }, { status: 403 });
    }

    const submittedEmail = typeof body?.email === 'string' ? body.email : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!submittedEmail.trim() || !password) {
      return NextResponse.json(
        { success: false, error: 'School email and contest password are required.' },
        { status: 400 }
      );
    }

    const email = normalizeStudentEmail(submittedEmail);
    if (!email) {
      return NextResponse.json({ success: false, error: SCHOOL_EMAIL_MESSAGE }, { status: 400 });
    }

    const participant = await EventService.loginStudent(email, password);
    if (!participant) {
      return NextResponse.json(
        { success: false, error: 'Invalid school email or contest password.' },
        { status: 401 }
      );
    }

    return NextResponse.json({ success: true, participant });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Sign-in is temporarily unavailable. Please try again.' },
      { status: 500 }
    );
  }
}
