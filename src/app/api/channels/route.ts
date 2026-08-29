import { NextResponse } from 'next/server';

import { listChannels } from '@/server/node-service';

export const dynamic = 'force-dynamic';

export function GET(request: Request): NextResponse {
  // `?simulate=error` lets the error and retry states be exercised by hand and
  // by the Playwright suite without stubbing the network.
  const simulate = new URL(request.url).searchParams.get('simulate');
  if (simulate === 'error') {
    return NextResponse.json(
      { error: 'lnd unavailable: connection to litd was reset' },
      { status: 503 },
    );
  }

  return NextResponse.json(
    { channels: listChannels() },
    { headers: { 'cache-control': 'no-store' } },
  );
}
