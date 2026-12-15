import { NextResponse } from 'next/server';
import { EventService } from '@/lib/store/event-store';
import { desktopRequest, DEVICE_MESSAGE } from '@/lib/device';

export const dynamic = 'force-dynamic';

/**
 * Finalists report their in-progress attempt (about once a second) while the
 * Grand Final is live, so spectators see the race as it happens. Nothing is
 * stored; the hub broadcasts it to live viewers and forgets it.
 */
export async function POST(request: Request) {
  if (!desktopRequest(request.headers)) {
    return NextResponse.json({ success: false, error: DEVICE_MESSAGE }, { status: 403 });
  }
  try {
    const body = await request.json();
    const { participantId, sessionId } = body;
    if (!participantId || !sessionId) {
      return NextResponse.json({ success: false, error: 'Missing participant identity.' }, { status: 400 });
    }

    const event = await EventService.getActiveEvent();
    if (event.final_status !== 'LIVE') {
      return NextResponse.json({ success: false, error: 'The Grand Final is not live.' }, { status: 409 });
    }
    if (!event.finalist_ids.includes(participantId)) {
      return NextResponse.json({ success: false, error: 'Not a finalist.' }, { status: 403 });
    }

    const participant = await EventService.getParticipant(participantId);
    if (!participant || participant.disqualified || participant.session_id !== sessionId ||
        !EventService.reportFinalProgress(body, event)) {
      return NextResponse.json({ success: false, error: 'Unknown participant session.' }, { status: 403 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Bad request' }, { status: 400 });
  }
}
