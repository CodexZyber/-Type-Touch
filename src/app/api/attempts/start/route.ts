import { NextResponse } from 'next/server';
import { EventService } from '@/lib/store/event-store';
import { desktopRequest, DEVICE_MESSAGE } from '@/lib/device';

export async function POST(request: Request) {
  if (!desktopRequest(request.headers)) {
    return NextResponse.json({ success: false, error: DEVICE_MESSAGE }, { status: 403 });
  }
  try {
    const start = await EventService.startAttempt(await request.json());
    return NextResponse.json({ success: true, ...start }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Cannot start test.' }, { status: 400 });
  }
}
