import { NextResponse } from 'next/server';
import { EventService } from '@/lib/store/event-store';
import { desktopRequest, DEVICE_MESSAGE } from '@/lib/device';

export async function POST(request: Request) {
  if (!desktopRequest(request.headers)) {
    return NextResponse.json({ success: false, error: DEVICE_MESSAGE }, { status: 403 });
  }
  try {
    const body = await request.json();
    // Older tabs expect the passage on the event feed and cannot use this ticket.
    // Refuse the request before it can consume their attempt.
    if (body?.includePassage !== true) {
      return NextResponse.json({
        success: false, error: 'The contest has been updated. Refresh this page before starting. No attempt was used.',
      }, { status: 409 });
    }
    const start = await EventService.startAttempt(body);
    return NextResponse.json({ success: true, ...start }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Cannot start test.' }, { status: 400 });
  }
}
