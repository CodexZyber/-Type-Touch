import { NextResponse } from 'next/server';
import { EventService } from '@/lib/store/event-store';

export async function POST(request: Request) {
  try {
    const cancelled = await EventService.forfeitAttempt(await request.json());
    return NextResponse.json({ success: cancelled }, { status: cancelled ? 200 : 409 });
  } catch {
    return NextResponse.json({ success: false }, { status: 400 });
  }
}
