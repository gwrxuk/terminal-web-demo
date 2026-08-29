import { NextResponse } from 'next/server';

import { QuoteError, quoteSwap } from '@/server/node-service';
import type { SwapKind } from '@/lib/types';

export const dynamic = 'force-dynamic';

export function GET(request: Request): NextResponse {
  const params = new URL(request.url).searchParams;
  const kind = params.get('kind');
  const amountSat = Number(params.get('amountSat'));

  if (kind !== 'LOOP_OUT' && kind !== 'LOOP_IN') {
    return NextResponse.json(
      { error: 'kind must be LOOP_OUT or LOOP_IN' },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(quoteSwap(kind satisfies SwapKind, amountSat));
  } catch (error) {
    if (error instanceof QuoteError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
