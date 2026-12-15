import { NextResponse } from 'next/server';
import { EventService } from '@/lib/store/event-store';
import { desktopRequest, DEVICE_MESSAGE } from '@/lib/device';

export async function POST(request: Request) {
  if (!desktopRequest(request.headers)) {
    return NextResponse.json({ success: false, error: DEVICE_MESSAGE }, { status: 403 });
  }
  try {
    const result = await EventService.submitAttempt(await request.json());
    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Submission rejected by server' },
      { status: 400 }
    );
  }
}
