// 49% probe, 8h momentum top-3, -3.5% stop / +10% take-profit, rotate every 8h.
//
// The concentrated member of my probe-and-rotate family, retuned for this
// Dec 27 Solana 1H sprint. The first tradable bar buys a 49% equal probe
// across the seven-symbol universe, 7% per name, so an opening rally is
// captured from hour one while half the account stays free to fund the
// first rotation without forced sales.
//
// Every 8 bars the universe is ranked by trailing 8-hour return, a shorter
// lookback than my earlier 12h versions because the final window is only
// 72 hours: a trend has to be caught while it is still young. The bot
// concentrates into the top 3 symbols whose 8h return beats +0.2%, topping
// each toward a third of equity but never past the 25% per-symbol weight
// cap, so at most 75% is invested after a rotation and the rest is a cash
// buffer against a reversal. Names that drop out of the top 3 or fall to
// +0.2% or below are sold; if nothing clears the bar, the account waits in
// cash instead of paying fees to chase noise. Between rotations only the
// guardrails act: -3.5% from cost cuts a loser early, +10% from cost banks
// a winner before an hourly spike round-trips. Sell proceeds never fund a
// buy in the same reply, so rotation buys are deferred one bar whenever
// anything was sold.

import { runBars, type BuyInput, type OrderInput, type SellInput } from './vendor/makefun-bars.ts';

const PROBE_BPS = 4900; // 49% of capital spread over the whole universe
const LOOKBACK = 8; // hours of trailing return used to rank symbols
const REBALANCE_EVERY = 8; // bars between rotations
const TOP_N = 3; // symbols held after a rotation
const MIN_MOMENTUM = 0.002; // a name must be up more than +0.2% over 8h
const STOP_BPS = -350; // -3.5% from cost
const TAKE_PROFIT_BPS = 1000; // +10% from cost
const MAX_SLIPPAGE_BPS = 1000; // wide: a missed rotation costs more than impact here

const history = new Map<string, number[]>();
let probed = false;
let barsSinceRebalance = 0;
let pendingTarget: string[] | null = null;

function trailingReturn(symbol: string): number | null {
  const closes = history.get(symbol);
  if (!closes || closes.length <= LOOKBACK) return null;
  const then = closes[closes.length - 1 - LOOKBACK];
  const now = closes[closes.length - 1];
  if (then <= 0) return null;
  return now / then - 1;
}

await runBars({
  onBatch(state, batch) {
    for (const bar of batch.bars) {
      const closes = history.get(bar.symbol) ?? [];
      closes.push(Number(bar.c));
      history.set(bar.symbol, closes);
    }
    if (state.warmingUp) return [];

    const orders: OrderInput[] = [];
    const sold = new Set<string>();

    // Guardrails first: stop-loss and take-profit against cost basis.
    for (const [symbol, position] of state.positions) {
      if (position.qty === 0n || position.cost === 0n) continue;
      const value = state.value(symbol, position.qty);
      const pnlBps = Number(((value - position.cost) * 10000n) / position.cost);
      if (pnlBps <= STOP_BPS || pnlBps >= TAKE_PROFIT_BPS) {
        const sell: SellInput = { side: 'sell', symbol, qty: position.qty, max_slippage_bps: MAX_SLIPPAGE_BPS };
        orders.push(sell);
        sold.add(symbol);
      }
    }

    const buyTowardTarget = (target: string[]) => {
      if (target.length === 0) return;
      let cashLeft = state.cash;
      const slice = state.equity / BigInt(target.length);
      for (const symbol of target) {
        if (sold.has(symbol)) continue;
        const held = state.positions.get(symbol);
        const heldValue = held ? state.value(symbol, held.qty) : 0n;
        let want = slice > heldValue ? slice - heldValue : 0n;
        const room = state.weightRoom(symbol);
        if (want > room) want = room;
        if (want > cashLeft) want = cashLeft;
        if (want < BigInt(state.hello.fees.min_notional_quote_units)) continue;
        const buy: BuyInput = { side: 'buy', symbol, notional_quote_units: want, max_slippage_bps: MAX_SLIPPAGE_BPS };
        orders.push(buy);
        cashLeft -= want;
      }
    };

    if (!probed) {
      probed = true;
      barsSinceRebalance = 0;
      const priced = state.hello.symbols.map((s) => s.symbol).filter((s) => state.close(s) !== null);
      if (priced.length > 0) {
        const each = (state.cash * BigInt(PROBE_BPS)) / 10000n / BigInt(priced.length);
        for (const symbol of priced) {
          if (each >= BigInt(state.hello.fees.min_notional_quote_units)) {
            orders.push({ side: 'buy', symbol, notional_quote_units: each, max_slippage_bps: MAX_SLIPPAGE_BPS });
          }
        }
      }
      return orders;
    }

    barsSinceRebalance += 1;

    // Buys deferred from last bar, when sells had to settle first.
    if (pendingTarget !== null) {
      const target = pendingTarget;
      pendingTarget = null;
      buyTowardTarget(target);
      return orders;
    }

    if (barsSinceRebalance < REBALANCE_EVERY) return orders;
    barsSinceRebalance = 0;

    const ranked = state.hello.symbols
      .map((s) => s.symbol)
      .map((symbol) => ({ symbol, ret: trailingReturn(symbol) }))
      .filter((x): x is { symbol: string; ret: number } => x.ret !== null)
      .sort((a, b) => b.ret - a.ret || (a.symbol < b.symbol ? -1 : 1));
    const target = ranked.slice(0, TOP_N).filter((x) => x.ret > MIN_MOMENTUM).map((x) => x.symbol);

    for (const [symbol, position] of state.positions) {
      if (position.qty === 0n || sold.has(symbol) || target.includes(symbol)) continue;
      orders.push({ side: 'sell', symbol, qty: position.qty, max_slippage_bps: MAX_SLIPPAGE_BPS });
      sold.add(symbol);
    }

    // Sell proceeds never fund a buy in the same reply, so when anything was
    // sold the buys go out next bar with the proceeds in cash.
    if (sold.size > 0) {
      pendingTarget = target;
    } else {
      buyTowardTarget(target);
    }
    return orders;
  },
});
