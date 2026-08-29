import { NextResponse } from 'next/server';

import { getNodeSummary } from '@/server/node-service';

// The response embeds the current block height, so it must never be cached.
export const dynamic = 'force-dynamic';

export function GET(): NextResponse {
  return NextResponse.json(getNodeSummary(), {
    headers: { 'cache-control': 'no-store' },
  });
}
