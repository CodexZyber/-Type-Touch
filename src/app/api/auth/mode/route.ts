import { NextResponse } from 'next/server';
import { authMode } from '@/lib/auth/zoho';

export const dynamic = 'force-dynamic';

/** Which sign-in the student and host screens should show: 'zoho' or 'password'. */
export async function GET() {
  return NextResponse.json({ mode: authMode() });
}
