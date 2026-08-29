import { NextResponse } from 'next/server';

import { QuoteError, createSwap, listSwaps } from '@/server/node-service';

export const dynamic = 'force-dynamic';

export function GET(): NextResponse {
  return NextResponse.json(
    { swaps: listSwaps() },
    { headers: { 'cache-control': 'no-store' } },
  );
}

interface CreateSwapBody {
  kind?: unknown;
  amountSat?: unknown;
  channelPoints?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  let body: CreateSwapBody;
  try {
    body = (await request.json()) as CreateSwapBody;
  } catch {
    return NextResponse.json({ error: 'Request body must be JSON' }, { status: 400 });
  }

  const { kind, amountSat, channelPoints } = body;
  if (kind !== 'LOOP_OUT' && kind !== 'LOOP_IN') {
    return NextResponse.json(
      { error: 'kind must be LOOP_OUT or LOOP_IN' },
      { status: 400 },
    );
  }
  if (typeof amountSat !== 'number') {
    return NextResponse.json({ error: 'amountSat must be a number' }, { status: 400 });
  }
  const scoped =
    Array.isArray(channelPoints) && channelPoints.every((p) => typeof p === 'string')
      ? (channelPoints as string[])
      : [];

  try {
    return NextResponse.json(createSwap(kind, amountSat, scoped), { status: 201 });
  } catch (error) {
    if (error instanceof QuoteError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
