/**
 * Órdenes abiertas (límite, TP/SL, trigger…) con su precio objetivo y cuánto falta para alcanzarlo.
 * Referencia para medir: venta → costo promedio de la tenencia; compra → precio de la última venta (swing) o costo promedio.
 */
import type { OpenOrder, StrategyOrder, Ticker } from './bitget.js';
import type { OrderHistoryRow } from './db.js';
import type { FuturesHolding, PriceBook, SpotHolding } from './portfolio.js';
import { splitSymbol } from './portfolio.js';

export type OrderKind = 'limit' | 'market' | 'tp' | 'sl' | 'trigger' | 'trailing' | 'other';
export type RefType = 'avgCost' | 'lastSell' | 'entry' | null;

export interface OpenOrderView {
  id: string;
  category: string;
  market: 'spot' | 'futures';
  symbol: string;
  coin: string;
  quote: string;
  side: 'buy' | 'sell';
  kind: OrderKind;
  strategyType: string | null;
  createdTime: number;
  qty: number;
  filledQty: number;
  /** Precio objetivo en la moneda de cotización (límite, o precio de disparo para TP/SL/trigger). */
  targetPrice: number;
  targetUsd: number | null;
  currentPrice: number | null;
  /** Cuánto tiene que moverse el precio actual para llegar al objetivo (+ = subir, − = bajar). */
  distancePct: number | null;
  valueUsd: number | null;
  /** Precio de referencia en USD (ver RefType) */
  refType: RefType;
  refUsd: number | null;
  /** Objetivo vs. referencia: venta = ganancia % al ejecutarse; compra = descuento % vs. la venta/costo. */
  targetVsRefPct: number | null;
  /** Solo ventas spot: ganancia estimada en USD si se ejecuta al objetivo (vs. costo promedio). */
  pnlAtTargetUsd: number | null;
  /** Avance desde la referencia hasta el objetivo (0 = en la referencia, 1 = objetivo alcanzado). */
  progressPct: number | null;
  /** Solo ventas spot: % de la tenencia que cubre la orden. */
  coversPct: number | null;
}

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

// Fracciones (0.05 = 5 %), igual que el resto del backend.
const pct = (a: number | null, b: number | null) => (a != null && b != null && b !== 0 ? a / b - 1 : null);

interface Ctx {
  prices: PriceBook;
  futTickers: Map<string, Ticker>;
  spotByCoin: Map<string, SpotHolding>;
  futBySymbol: Map<string, FuturesHolding>;
}

function view(
  base: Omit<
    OpenOrderView,
    'coin' | 'quote' | 'targetUsd' | 'currentPrice' | 'distancePct' | 'valueUsd' | 'refType' | 'refUsd' | 'targetVsRefPct' | 'pnlAtTargetUsd' | 'progressPct' | 'coversPct' | 'market'
  >,
  ctx: Ctx,
): OpenOrderView {
  const isSpot = base.category === 'SPOT' || base.category === 'MARGIN';
  const { base: rawCoin, quote } = splitSymbol(base.symbol.toUpperCase());
  const quoteUsd = ctx.prices.usd(quote);

  let currentPrice: number | null;
  if (isSpot) currentPrice = ctx.prices.last(base.symbol);
  else {
    const t = ctx.futTickers.get(base.symbol.toUpperCase());
    currentPrice = t ? num(t.lastPrice) || null : (ctx.futBySymbol.get(base.symbol.toUpperCase())?.markPrice ?? null);
  }

  const targetUsd = quoteUsd != null ? base.targetPrice * quoteUsd : null;
  const remaining = Math.max(base.qty - base.filledQty, 0);
  const holding = isSpot ? ctx.spotByCoin.get(rawCoin) : undefined;
  const pos = !isSpot ? ctx.futBySymbol.get(base.symbol.toUpperCase()) : undefined;

  let refType: RefType = null;
  let refUsd: number | null = null;
  if (isSpot && holding) {
    if (base.side === 'sell' && holding.avg.price != null) {
      refType = 'avgCost';
      refUsd = holding.avg.price;
    } else if (base.side === 'buy') {
      if (holding.lastSellOp) {
        refType = 'lastSell';
        refUsd = holding.lastSellOp.priceUsd;
      } else if (holding.avg.price != null) {
        refType = 'avgCost';
        refUsd = holding.avg.price;
      }
    }
  } else if (pos && quoteUsd != null) {
    refType = 'entry';
    refUsd = pos.avgPrice * quoteUsd;
  }

  const currentUsd = currentPrice != null && quoteUsd != null ? currentPrice * quoteUsd : null;
  let progressPct: number | null = null;
  if (refUsd != null && targetUsd != null && currentUsd != null && targetUsd !== refUsd) {
    progressPct = (currentUsd - refUsd) / (targetUsd - refUsd);
  }

  const holdQty = holding ? holding.accountQty : 0;
  return {
    ...base,
    market: isSpot ? 'spot' : 'futures',
    coin: holding?.coin ?? pos?.symbol.replace(quote, '') ?? rawCoin,
    quote,
    targetUsd,
    currentPrice,
    distancePct: pct(base.targetPrice, currentPrice),
    valueUsd: targetUsd != null ? targetUsd * remaining : null,
    refType,
    refUsd,
    targetVsRefPct: pct(targetUsd, refUsd),
    pnlAtTargetUsd:
      isSpot && base.side === 'sell' && refType === 'avgCost' && targetUsd != null && refUsd != null ? (targetUsd - refUsd) * remaining : null,
    progressPct,
    coversPct: isSpot && base.side === 'sell' && holdQty > 0 ? Math.min(remaining / holdQty, 1) : null,
  };
}

function kindOfStrategy(type: string): OrderKind {
  if (type === 'trigger') return 'trigger';
  if (type === 'trailing_stop') return 'trailing';
  return 'other';
}

export function buildOrders(
  open: OpenOrder[],
  strategy: StrategyOrder[],
  ctx: Omit<Ctx, 'spotByCoin' | 'futBySymbol'> & { spot: SpotHolding[]; futures: FuturesHolding[] },
): OpenOrderView[] {
  const full: Ctx = {
    prices: ctx.prices,
    futTickers: ctx.futTickers,
    spotByCoin: new Map(ctx.spot.map((s) => [s.coin.toUpperCase(), s])),
    futBySymbol: new Map(ctx.futures.map((f) => [f.symbol.toUpperCase(), f])),
  };
  const out: OpenOrderView[] = [];

  for (const o of open) {
    const price = num(o.price);
    out.push(
      view(
        {
          id: o.orderId,
          category: o.category,
          symbol: o.symbol,
          side: o.side,
          kind: o.orderType === 'market' ? 'market' : 'limit',
          strategyType: null,
          createdTime: num(o.createdTime),
          qty: num(o.qty),
          filledQty: num(o.cumExecQty),
          targetPrice: price,
        },
        full,
      ),
    );
    // TP/SL adjuntos a la orden: los mostramos como filas propias
    for (const [k, v] of [
      ['tp', o.takeProfit],
      ['sl', o.stopLoss],
    ] as const) {
      if (num(v) > 0) {
        out.push(
          view(
            {
              id: `${o.orderId}:${k}`,
              category: o.category,
              symbol: o.symbol,
              side: o.side === 'buy' ? 'sell' : 'buy',
              kind: k,
              strategyType: 'attached',
              createdTime: num(o.createdTime),
              qty: num(o.qty),
              filledQty: 0,
              targetPrice: num(v),
            },
            full,
          ),
        );
      }
    }
  }

  for (const s of strategy) {
    if (s.status && s.status !== 'pending' && s.status !== 'submitting') continue;
    const base = {
      category: s.category,
      symbol: s.symbol,
      side: s.side,
      strategyType: s.type,
      createdTime: num(s.createdTime),
      qty: num(s.qty),
      filledQty: 0,
    };
    if (s.type === 'tpsl' || s.type === 'oco') {
      if (num(s.takeProfit) > 0) out.push(view({ ...base, id: `${s.orderId}:tp`, kind: 'tp', targetPrice: num(s.takeProfit) }, full));
      if (num(s.stopLoss) > 0) out.push(view({ ...base, id: `${s.orderId}:sl`, kind: 'sl', targetPrice: num(s.stopLoss) }, full));
    } else {
      const price = num(s.triggerPrice) || num(s.triggerOrderPrice);
      if (price > 0) out.push(view({ ...base, id: s.orderId, kind: kindOfStrategy(s.type), targetPrice: price }, full));
    }
  }

  // Las más cercanas a ejecutarse primero
  return out.sort((a, b) => Math.abs(a.distancePct ?? Infinity) - Math.abs(b.distancePct ?? Infinity));
}

// ---------------- Historial ----------------

export type ClosedStatus = 'filled' | 'cancelled' | 'partial' | 'other';

export interface ClosedOrderView {
  id: string;
  category: string;
  market: 'spot' | 'futures';
  symbol: string;
  coin: string;
  quote: string;
  side: 'buy' | 'sell';
  kind: OrderKind;
  /** partial = se canceló después de ejecutarse en parte */
  status: ClosedStatus;
  rawStatus: string;
  cancelReason: string | null;
  /** Precio pedido en la moneda de cotización (0 en órdenes a mercado) */
  orderPrice: number;
  /** Precio promedio de ejecución, si se ejecutó algo */
  avgPrice: number | null;
  qty: number;
  filledQty: number;
  createdTime: number;
  closedTime: number;
  currentPrice: number | null;
  /** Cuánto tendría que moverse hoy el precio para llegar al precio pedido */
  distancePct: number | null;
}

function closedStatus(r: OrderHistoryRow): ClosedStatus {
  if (r.status === 'filled') return 'filled';
  if (r.status === 'cancelled' || r.status === 'canceled') return r.filled_qty > 0 ? 'partial' : 'cancelled';
  return 'other';
}

export function buildOrderHistory(
  rows: OrderHistoryRow[],
  ctx: { prices: PriceBook; futTickers: Map<string, Ticker>; spot: SpotHolding[] },
): ClosedOrderView[] {
  const names = new Map(ctx.spot.map((s) => [s.coin.toUpperCase(), s.coin]));
  return rows.map((r) => {
    const isSpot = r.category === 'SPOT' || r.category === 'MARGIN';
    const symbol = r.symbol.toUpperCase();
    const { base, quote } = splitSymbol(symbol);
    const currentPrice = isSpot ? ctx.prices.last(symbol) : num(ctx.futTickers.get(symbol)?.lastPrice) || null;
    return {
      id: r.order_id,
      category: r.category,
      market: isSpot ? 'spot' : 'futures',
      symbol: r.symbol,
      coin: isSpot ? (names.get(base) ?? base) : base,
      quote,
      side: r.side,
      kind: r.order_type === 'market' ? 'market' : 'limit',
      status: closedStatus(r),
      rawStatus: r.status,
      cancelReason: r.cancel_reason,
      orderPrice: r.price,
      avgPrice: r.avg_price > 0 ? r.avg_price : null,
      qty: r.qty,
      filledQty: r.filled_qty,
      createdTime: r.created_time,
      closedTime: r.updated_time,
      currentPrice,
      distancePct: r.price > 0 ? pct(r.price, currentPrice) : null,
    };
  });
}
