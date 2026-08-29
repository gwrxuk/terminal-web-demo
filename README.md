# Terminal Web Demo

A Lightning node operations console: channel liquidity, swap execution, and the
state management that keeps both honest. Built as a work sample for the
[Lightning Labs Terminal Web](https://terminal.lightning.engineering) full-stack
role, on the stack that application actually uses — Next.js with server-side
rendering, React, MobX, Emotion, IndexedDB persistence, and an RPC layer shaped
like Lightning Node Connect.

It runs with no Bitcoin node, no wallet, and no network access. A deterministic
in-process mock stands in for `litd` and the Loop server, behind the same
interfaces a real integration would implement.

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # 107 unit tests
npm run test:e2e # Playwright, against a production build
```

![Dashboard](docs/dashboard.png)

## What it does

The dashboard answers the question a node operator opens a console to ask: can I
still send, can I still receive, and what is about to break. It shows the split
between outbound and inbound liquidity, groups channels by how badly they have
drifted to one side, and lists recent swap activity.

![Channels](docs/channels.png)

The channels view is a sortable, filterable table of every channel with a
liquidity bar per row. Selecting a channel opens a detail panel with the numbers
that decide what to do next, including the channel reserve broken out separately
from the local balance, because the reserve is the difference between a balance
you can spend and a payment that fails for no visible reason.

![Loop](docs/swaps.png)

The Loop view quotes and executes submarine swaps. A quote is fetched from the
service, reviewed with its fee breakdown, confirmed, and then followed through
the real state sequence a Loop swap goes through: initiated, HTLC published,
preimage revealed, settled or failed. Changing the amount, the direction, or the
channel scope invalidates the quote and walks back to the first step, so the fee
on screen is always the fee about to be paid.

Settings holds display units, the channel list filter, and the LNC pairing
fields. Everything is persisted to IndexedDB and reapplied on load.

## Architecture

```
src/
  app/          Next.js App Router: layout does the SSR fetch, routes are thin
    api/        REST endpoints standing in for litd and the Loop service
  lib/
    lnc/        LightningTransport interface + HTTP implementation
    loop-api.ts REST client for swap terms, quotes, and execution
    db.ts       Dexie/IndexedDB persistence
    format.ts   Amount, hex, and relative-time formatting
  server/       The mock node. Deterministic, seeded, server-only
  store/        MobX stores: Root, Node, Channel, Swap, Settings
  viewmodels/   Per-channel presentation logic as MobX computeds
  components/   Emotion-styled React, all observers
```

Data flows in one direction. The root layout fetches a node snapshot on the
server and hands it to the MobX root store as initial state, so the first paint
is real balances rather than a spinner, and the client's first render produces
identical markup because it starts from the same snapshot. Stores own all
mutable state and expose derived values as computeds. Components observe and
render; none of them fetch, and none of them format.

Three details in that flow are worth calling out.

The store is created inside `useState` in a client provider rather than at module
scope. A module-level singleton is shared across concurrent SSR requests on the
same server process, which leaks one user's node state into another user's
response. This is the kind of bug that never shows up in development.

Everything time-dependent is threaded through explicitly. The server captures
`now` once and passes it down; `formatRelativeTime` takes it as an argument;
`useNow` returns the server timestamp until after mount. Reading the clock or
the host locale during render is the standard way to get a hydration mismatch
that only reproduces on someone else's machine.

Stores depend on the `LightningTransport` interface, never on `fetch`. That is
what makes the unit tests possible without stubbing the network, and it is the
seam where a real `@lightninglabs/lnc-web` client would go. Swap state lives on
the server as a pure function of elapsed time rather than a chain of timers,
which survives module reloads in development and makes the transitions directly
testable.

## Testing

The unit suite covers the layers where a bug would be expensive: liquidity
classification and the reserve arithmetic, filter and sort behaviour, request
races where a slow response could overwrite a newer one, quote invalidation,
and the swap state machine. Fakes implement the same interfaces the production
code depends on, so a test failure means the logic is wrong rather than that a
mock drifted.

The Playwright suite drives a production build. One test loads the dashboard with
JavaScript disabled, which is the only way to prove the SSR path actually works
rather than being papered over by a fast hydration. Others check that the unit
preference survives a reload through IndexedDB, that hiding inactive channels
removes exactly the offline rows, that a failing node produces an alert with a
retry rather than an empty table, and that a submitted swap is followed to
settlement by polling alone.

Failure states are reachable by hand: append `?simulate=error` to any route and
the channel fetch returns a 503.

## Connecting a real node

`createTransport()` in `src/lib/lnc/index.ts` is the switch. Implementing
`LightningTransport` over `@lightninglabs/lnc-web` (WASM client, pairing phrase
exchanged for a long-lived key, gRPC tunnelled through the mailbox server) and
returning it from that factory is the whole integration. No store and no
component changes, because nothing above the interface knows how bytes reach the
node.

The REST routes under `src/app/api` play the part of the Lightning Labs hosted
services. They are deliberately separate from the transport: swap terms come
from Loop over HTTPS while channel state comes from the operator's own node over
the tunnel, and the two fail independently. The UI has to be able to say which
one is down.

## Notes on scope

The mock node is fixed at 18 channels from a fixed seed. Real Terminal Web deals
with operators who have hundreds, which would need row virtualisation and a
different fetch strategy; the sorting and filtering here is deliberately kept in
MobX computeds because at this size that is the simpler correct answer.

Fee bumping, channel open and close, Pool, and Taproot Assets are out of scope.
The Loop flow was chosen instead because it is the one that moves money and
therefore the one where the loading, error, and invalidation states matter most.

## Built with

Next.js 15, React 19, TypeScript in strict mode with `noUncheckedIndexedAccess`,
MobX 6, Emotion 11, Dexie 4, Jest, and Playwright. Developed with Claude Code.
