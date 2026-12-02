/**
 * Arma la vista de portafolio: saldos actuales (API) + historial de fills (SQLite) + precios (tickers públicos).
 * Calcula costo por dos métodos: promedio ponderado y FIFO.
 */
import {
  getAccountAssets,
  getFundingAssets,
  getPositions,
  getSavingsAssets,
  getTickers,
  getOpenOrders,
  getStrategyOrders,
  FUTURES_CATEGORIES,
  type Category,
  type StrategyOrder,
  type Position,
  type SavingsAsset,
  type Ticker,
} from './bitget.js';
import { buildOrderHistory, buildOrders, type ClosedOrderView, type OpenOrderView } from './orders.js';
import { loadFills, loadFundingTrades, loadOrderHistory, type FillRow, type FundingRow } from './db.js';

// Monedas de cotización que tratamos como 1 USD (aproximación).
const USD_STABLES = new Set(['USDT', 'USDC', 'USD1', 'USDE', 'FDUSD', 'DAI', 'TUSD', 'PYUSD', 'USD']);
// Monedas de cotización conocidas en pares spot, de la más larga a la más corta para el parseo por sufijo.
const QUOTES = ['FDUSD', 'PYUSD', 'USDT', 'USDC', 'USD1', 'USDE', 'TUSD', 'DAI', 'BTC', 'ETH', 'BGB', 'EUR', 'BRL', 'TRY', 'JPY', 'MXN'];

const EPS = 1e-12;
// Órdenes cerradas que se envían al panel (en la base quedan todas).
const ORDER_HISTORY_LIMIT = 300;
// Restos que Bitget no deja vender (por debajo del mínimo de orden): por debajo de este valor en USD se considera posición cerrada.
const DUST_USD = Number(process.env.DUST_USD) > 0 ? Number(process.env.DUST_USD) : 1;
const isDust = (qty: number, price: number | null) => qty < EPS || (price != null && qty * price < DUST_USD);

export function splitSymbol(symbol: string): { base: string; quote: string } {
  for (const q of QUOTES) {
    if (symbol.length > q.length && symbol.endsWith(q)) return { base: symbol.slice(0, -q.length), quote: q };
  }
  return { base: symbol, quote: 'USDT' };
}

// ---------------- Tipos de salida ----------------

export interface Operation {
  orderId: string;
  side: 'buy' | 'sell';
  symbol: string;
  quote: string;
  time: number;
  qty: number; // cantidad neta en base (después de comisión en base)
  grossQty: number;
  price: number; // precio promedio de ejecución en moneda de cotización
  priceUsd: number; // costo (o ingreso) unitario en USD incluyendo comisiones
  valueUsd: number; // costo total (compra) o ingreso neto (venta) en USD
  feeUsd: number;
  approxUsd: boolean; // true si la conversión a USD usó precio actual (cotización no estable)
  source: OpSource; // spot = libro de órdenes, funding = compra rápida/convert, ipo = IPO Prime
  // Solo compras (FIFO):
  remainingQty?: number;
  pnlUsd?: number;
  pnlPct?: number;
  // Solo ventas:
  realizedFifoUsd?: number;
  realizedAvgUsd?: number;
  /** Precio de ejecución en USD (sin comisiones) */
  execPriceUsd: number;
  /** Variación del precio actual respecto del precio de esta operación */
  changeSincePct: number | null;
  /** Compra: vs. la venta anterior (negativo = recompraste más barato). Venta: vs. la compra anterior (positivo = vendiste más caro). */
  vsPrevPct: number | null;
  vsPrevPrice: number | null;
}

export interface LastOp {
  time: number;
  priceUsd: number;
  qty: number;
  changeSincePct: number | null;
}

export interface CostBasis {
  price: number | null;
  costUsd: number;
  pnlUsd: number | null;
  pnlPct: number | null;
  realizedUsd: number;
  /** Costo de lo vendido (base para el % realizado) */
  realizedCostUsd: number;
  realizedPct: number | null;
}

export interface SpotHolding {
  coin: string;
  symbol: string; // par principal para gráfico/link, ej. BTCUSDT
  firstBuy: number | null;
  lastBuy: number | null;
  lastBuyOp: LastOp | null;
  lastSellOp: LastOp | null;
  accountQty: number; // saldo real: cuenta UTA + funding + earn
  accountBreakdown: { trading: number; funding: number; earn: number };
  trackedQty: number; // cantidad abierta según historial de compras
  untrackedQty: number; // saldo sin historial de compra conocido (depósitos, compras > 90 días, earn, etc.)
  price: number | null;
  change24h: number | null;
  valueUsd: number | null;
  avg: CostBasis;
  fifo: CostBasis;
  approxUsd: boolean;
  closed: boolean;
  operations: Operation[];
}

export interface FuturesHolding {
  category: string;
  symbol: string;
  posSide: string;
  marginCoin: string;
  marginMode: string;
  leverage: number;
  openedAt: number;
  size: number;
  avgPrice: number;
  markPrice: number;
  liquidationPrice: number;
  margin: number;
  unrealisedPnl: number;
  pnlPct: number;
  realisedPnl: number;
  funding: number;
  operations: {
    orderId: string;
    time: number;
    side: string;
    tradeSide: string | null;
    qty: number;
    price: number;
    fee: number;
    feeCoin: string;
    pnl: number | null;
  }[];
}

export interface EarnHolding {
  coin: string;
  periodType: string;
  period: string | null;
  amount: number;
  totalProfit: number;
  lastProfit: number;
  apy: number | null;
  valueUsd: number | null;
  profitUsd: number | null;
  holdDays: number | null;
}

export interface Portfolio {
  updatedAt: number;
  summary: {
    totalUsd: number | null;
    tradingEquityUsd: number | null;
    spotValueUsd: number;
    spotUnrealisedAvgUsd: number;
    spotUnrealisedFifoUsd: number;
    spotRealisedAvgUsd: number;
    spotRealisedFifoUsd: number;
    /** % sobre el costo: no realizado = P&L / costo de lo que tenés; realizado = P&L / costo de lo vendido */
    spotUnrealisedAvgPct: number | null;
    spotUnrealisedFifoPct: number | null;
    spotRealisedAvgPct: number | null;
    spotRealisedFifoPct: number | null;
    futuresUnrealisedPct: number | null;
    /** Bases de los % (USD): costo de lo que tenés, costo de lo vendido, margen de futuros */
    spotOpenCostAvgUsd: number;
    spotOpenCostFifoUsd: number;
    spotSoldCostAvgUsd: number;
    spotSoldCostFifoUsd: number;
    futuresMarginUsd: number;
    futuresUnrealisedUsd: number;
    earnValueUsd: number;
    earnProfitUsd: number;
    stablesUsd: number;
  };
  spot: SpotHolding[];
  futures: FuturesHolding[];
  earn: EarnHolding[];
  orders: OpenOrderView[];
  orderHistory: ClosedOrderView[];
  warnings: Warning[];
}

/** Aviso traducible: el frontend traduce `code` (ver web/src/i18n.tsx). */
export interface Warning {
  code: string;
  params?: Record<string, string | number>;
}

// ---------------- Helpers ----------------

function num(v: string | number | undefined | null): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

async function safe<T>(source: string, p: Promise<T>, warnings: Warning[], fallback: T, sourceParams: Record<string, string> = {}): Promise<T> {
  try {
    return await p;
  } catch (e) {
    warnings.push({ code: 'w_apiError', params: { source, ...sourceParams, message: e instanceof Error ? e.message : String(e) } });
    return fallback;
  }
}

export class PriceBook {
  private spot = new Map<string, Ticker>();
  constructor(tickers: Ticker[]) {
    for (const t of tickers) this.spot.set(t.symbol, t);
  }
  /** Precio actual en USD de una moneda (vía par COIN+USDT/USDC). */
  usd(c: string): number | null {
    const coin = c.toUpperCase();
    if (USD_STABLES.has(coin)) return 1;
    const t = this.spot.get(`${coin}USDT`) ?? this.spot.get(`${coin}USDC`);
    const p = t ? num(t.lastPrice) : 0;
    return p > 0 ? p : null;
  }
  change24h(c: string): number | null {
    const coin = c.toUpperCase();
    const t = this.spot.get(`${coin}USDT`) ?? this.spot.get(`${coin}USDC`);
    return t ? num(t.price24hPcnt) : null;
  }
  /** Último precio de un par spot exacto (en su moneda de cotización). */
  last(symbol: string): number | null {
    const t = this.spot.get(symbol.toUpperCase());
    const p = t ? num(t.lastPrice) : 0;
    return p > 0 ? p : null;
  }
  mainSymbol(c: string): string {
    const coin = c.toUpperCase();
    if (this.spot.has(`${coin}USDT`)) return `${coin}USDT`;
    if (this.spot.has(`${coin}USDC`)) return `${coin}USDC`;
    return `${coin}USDT`;
  }
}

// ---------------- Spot ----------------

export type OpSource = 'spot' | 'funding' | 'ipo';

export interface OrderAgg {
  orderId: string;
  symbol: string;
  base: string;
  quote: string;
  side: 'buy' | 'sell';
  time: number;
  grossQty: number;
  quoteValue: number;
  fees: Map<string, number>;
  source: OpSource;
}

/**
 * Compras/ventas hechas desde la cuenta Funding (compra rápida, convert, acciones Reality) e IPO Prime.
 * Cada operación deja dos registros con el mismo timestamp: el activo (+/-) y la stablecoin (-/+).
 * Se emparejan por timestamp, signo opuesto y el id más cercano.
 */
export function fundingOrders(rows: FundingRow[]): { orders: OrderAgg[]; unmatched: number } {
  // Los dos registros de una operación comparten timestamp; en IPO Prime pueden diferir unos ms/segundos.
  const TOLERANCE_MS = 5_000;
  const orders: OrderAgg[] = [];
  let unmatched = 0;
  const big = (id: string) => {
    try {
      return BigInt(id);
    } catch {
      return 0n;
    }
  };
  const stables = rows.filter((r) => USD_STABLES.has(r.coin.toUpperCase()) && r.amount !== 0);
  const assets = rows.filter((r) => !USD_STABLES.has(r.coin.toUpperCase()) && r.amount !== 0);
  const used = new Set<string>();
  for (const a of assets) {
    const aid = big(a.id);
    let best: FundingRow | undefined;
    let bestKey: [number, bigint] | undefined;
    for (const s of stables) {
      if (used.has(s.id) || Math.sign(s.amount) === Math.sign(a.amount)) continue;
      const dt = Math.abs(s.ts - a.ts);
      if (dt > TOLERANCE_MS) continue;
      // IPO Prime solo se empareja con IPO Prime, y transacciones con transacciones
      if ((s.group_type === 'ipo_prime') !== (a.group_type === 'ipo_prime')) continue;
      const d = big(s.id) - aid;
      const key: [number, bigint] = [dt, d < 0n ? -d : d];
      if (!bestKey || key[0] < bestKey[0] || (key[0] === bestKey[0] && key[1] < bestKey[1])) {
        best = s;
        bestKey = key;
      }
    }
    if (!best) {
      unmatched++;
      continue;
    }
    used.add(best.id);
    {
      orders.push({
        orderId: a.id,
        symbol: `${a.coin.toUpperCase()}${best.coin.toUpperCase()}`,
        base: a.coin,
        quote: best.coin.toUpperCase(),
        side: a.amount > 0 ? 'buy' : 'sell',
        time: a.ts,
        grossQty: Math.abs(a.amount),
        quoteValue: Math.abs(best.amount),
        fees: new Map(),
        source: a.group_type === 'ipo_prime' || best.group_type === 'ipo_prime' ? 'ipo' : 'funding',
      });
    }
  }
  return { orders, unmatched };
}

export function aggregateOrders(fills: FillRow[]): OrderAgg[] {
  const map = new Map<string, OrderAgg>();
  for (const f of fills) {
    const key = `${f.order_id}:${f.side}`;
    let o = map.get(key);
    if (!o) {
      const { base, quote } = splitSymbol(f.symbol);
      o = { orderId: f.order_id, symbol: f.symbol, base, quote, side: f.side, time: f.created_time, grossQty: 0, quoteValue: 0, fees: new Map(), source: 'spot' };
      map.set(key, o);
    }
    o.time = Math.min(o.time, f.created_time);
    o.grossQty += f.qty;
    o.quoteValue += f.value;
    let fees: { feeCoin: string; fee: string }[] = [];
    try {
      fees = JSON.parse(f.fees);
    } catch {
      /* ignore */
    }
    for (const fd of fees) {
      const amt = Math.abs(num(fd.fee));
      if (amt > 0) o.fees.set(fd.feeCoin, (o.fees.get(fd.feeCoin) ?? 0) + amt);
    }
  }
  return [...map.values()].sort((a, b) => a.time - b.time);
}

/**
 * @param orders   operaciones de todas las fuentes (spot + funding + ipo)
 * @param balances saldos por moneda, con clave en MAYÚSCULAS
 * @param names    nombre original de cada moneda (ej. RIONQ → rIONQ)
 */
export function buildSpot(
  orders: OrderAgg[],
  prices: PriceBook,
  balances: Map<string, { trading: number; funding: number; earn: number }>,
  names: Map<string, string> = new Map(),
): SpotHolding[] {
  const byCoin = new Map<string, OrderAgg[]>();
  for (const o of [...orders].sort((a, b) => a.time - b.time)) {
    const key = o.base.toUpperCase();
    if (USD_STABLES.has(key)) continue; // ej. USDCUSDT: no es una inversión
    if (!names.has(key)) names.set(key, o.base);
    const list = byCoin.get(key) ?? [];
    list.push(o);
    byCoin.set(key, list);
  }

  const coins = new Set<string>([...byCoin.keys()]);
  for (const [coin, b] of balances) {
    if (!USD_STABLES.has(coin) && b.trading + b.funding + b.earn > EPS) coins.add(coin);
  }

  const out: SpotHolding[] = [];
  for (const key of coins) {
    const coin = names.get(key) ?? key;
    const list = byCoin.get(key) ?? [];
    const price = prices.usd(key);
    const bal = balances.get(key) ?? { trading: 0, funding: 0, earn: 0 };
    const accountQty = bal.trading + bal.funding + bal.earn;

    // Método promedio ponderado
    let avgQty = 0;
    let avgCost = 0;
    let avgRealized = 0;
    let avgRealizedCost = 0;
    // Método FIFO
    const lots: Operation[] = [];
    let fifoRealized = 0;
    let fifoRealizedCost = 0;
    let approx = false;
    const operations: Operation[] = [];
    let prevBuyPx: number | null = null;
    let prevSellPx: number | null = null;

    for (const o of list) {
      const quoteUsd = prices.usd(o.quote);
      const isStableQuote = USD_STABLES.has(o.quote);
      if (!isStableQuote) approx = true;
      const valueUsd = o.quoteValue * (quoteUsd ?? 0);
      let baseFee = 0;
      let feeUsd = 0;
      for (const [feeCoin, amt] of o.fees) {
        if (feeCoin.toUpperCase() === key) baseFee += amt;
        else {
          const p = prices.usd(feeCoin);
          if (!USD_STABLES.has(feeCoin)) approx = true;
          feeUsd += amt * (p ?? 0);
        }
      }
      const execPrice = o.grossQty > 0 ? o.quoteValue / o.grossQty : 0;
      const execPriceUsd = o.grossQty > 0 ? valueUsd / o.grossQty : 0;
      const changeSincePct = price != null && execPriceUsd > 0 ? price / execPriceUsd - 1 : null;
      const prevPx = o.side === 'buy' ? prevSellPx : prevBuyPx;
      const vsPrevPct = prevPx && execPriceUsd > 0 ? execPriceUsd / prevPx - 1 : null;
      const track = { execPriceUsd, changeSincePct, vsPrevPct, vsPrevPrice: prevPx };
      if (o.side === 'buy') prevBuyPx = execPriceUsd;
      else prevSellPx = execPriceUsd;

      if (o.side === 'buy') {
        const netQty = Math.max(o.grossQty - baseFee, 0);
        const cost = valueUsd + feeUsd;
        const op: Operation = {
          orderId: o.orderId,
          side: 'buy',
          symbol: o.symbol,
          quote: o.quote,
          time: o.time,
          qty: netQty,
          grossQty: o.grossQty,
          price: execPrice,
          priceUsd: netQty > 0 ? cost / netQty : 0,
          valueUsd: cost,
          feeUsd: feeUsd + baseFee * (price ?? 0),
          ...track,
          approxUsd: !isStableQuote,
          source: o.source,
          remainingQty: netQty,
        };
        operations.push(op);
        lots.push(op);
        avgQty += netQty;
        avgCost += cost;
      } else {
        const soldQty = o.grossQty + baseFee;
        const proceeds = valueUsd - feeUsd;
        const op: Operation = {
          orderId: o.orderId,
          side: 'sell',
          symbol: o.symbol,
          quote: o.quote,
          time: o.time,
          qty: soldQty,
          grossQty: o.grossQty,
          price: execPrice,
          priceUsd: soldQty > 0 ? proceeds / soldQty : 0,
          valueUsd: proceeds,
          feeUsd,
          approxUsd: !isStableQuote,
          source: o.source,
          ...track,
        };
        // Promedio: solo sobre la cantidad que tenemos registrada
        const matchedAvg = Math.min(soldQty, avgQty);
        if (matchedAvg > EPS) {
          const unit = avgCost / avgQty;
          const r = (proceeds * matchedAvg) / soldQty - unit * matchedAvg;
          avgRealized += r;
          avgRealizedCost += unit * matchedAvg;
          op.realizedAvgUsd = r;
          avgCost -= unit * matchedAvg;
          avgQty -= matchedAvg;
        }
        // FIFO
        let toConsume = soldQty;
        let fifoR = 0;
        let fifoC = 0;
        for (const lot of lots) {
          if (toConsume <= EPS) break;
          const rem = lot.remainingQty ?? 0;
          if (rem <= EPS) continue;
          const take = Math.min(rem, toConsume);
          fifoR += (proceeds * take) / soldQty - lot.priceUsd * take;
          fifoC += lot.priceUsd * take;
          lot.remainingQty = rem - take;
          toConsume -= take;
        }
        if (soldQty - toConsume > EPS) {
          op.realizedFifoUsd = fifoR;
          fifoRealized += fifoR;
          fifoRealizedCost += fifoC;
        }
        operations.push(op);
      }
    }

    if (avgQty < EPS) {
      avgQty = 0;
      avgCost = 0;
    }
    const fifoQty = lots.reduce((s, l) => s + (l.remainingQty ?? 0), 0);
    const fifoCost = lots.reduce((s, l) => s + (l.remainingQty ?? 0) * l.priceUsd, 0);
    const trackedQty = avgQty;

    for (const lot of lots) {
      if (price != null && lot.priceUsd > 0) {
        lot.pnlPct = price / lot.priceUsd - 1;
        lot.pnlUsd = (price - lot.priceUsd) * (lot.remainingQty ?? 0);
      }
    }

    const avgPrice = avgQty > EPS ? avgCost / avgQty : null;
    const fifoPrice = fifoQty > EPS ? fifoCost / fifoQty : null;
    const buys = list.filter((o) => o.side === 'buy');
    const toLast = (op: Operation | undefined): LastOp | null =>
      op ? { time: op.time, priceUsd: op.execPriceUsd, qty: op.qty, changeSincePct: op.changeSincePct } : null;
    const lastBuyOp = toLast([...operations].reverse().find((op) => op.side === 'buy'));
    const lastSellOp = toLast([...operations].reverse().find((op) => op.side === 'sell'));

    out.push({
      coin,
      symbol: prices.mainSymbol(key),
      firstBuy: buys.length ? buys[0].time : null,
      lastBuy: buys.length ? buys[buys.length - 1].time : null,
      lastBuyOp,
      lastSellOp,
      accountQty,
      accountBreakdown: bal,
      trackedQty,
      untrackedQty: Math.max(accountQty - trackedQty, 0),
      price,
      change24h: prices.change24h(key),
      valueUsd: price != null ? accountQty * price : null,
      avg: {
        price: avgPrice,
        costUsd: avgCost,
        pnlUsd: price != null && avgPrice != null ? (price - avgPrice) * avgQty : null,
        pnlPct: price != null && avgPrice ? price / avgPrice - 1 : null,
        realizedUsd: avgRealized,
        realizedCostUsd: avgRealizedCost,
        realizedPct: avgRealizedCost > EPS ? avgRealized / avgRealizedCost : null,
      },
      fifo: {
        price: fifoPrice,
        costUsd: fifoCost,
        pnlUsd: price != null && fifoPrice != null ? (price - fifoPrice) * fifoQty : null,
        pnlPct: price != null && fifoPrice ? price / fifoPrice - 1 : null,
        realizedUsd: fifoRealized,
        realizedCostUsd: fifoRealizedCost,
        realizedPct: fifoRealizedCost > EPS ? fifoRealized / fifoRealizedCost : null,
      },
      approxUsd: approx,
      closed: isDust(accountQty, price) && isDust(trackedQty, price),
      operations: operations.sort((a, b) => b.time - a.time),
    });
  }

  return out.sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0));
}

// ---------------- Futuros ----------------

function buildFutures(positions: Position[], fills: FillRow[]): FuturesHolding[] {
  return positions
    .filter((p) => num(p.total) > 0)
    .map((p) => {
      const opened = num(p.createdTime);
      const ops = fills
        .filter((f) => f.category === p.category && f.symbol === p.symbol && f.created_time >= opened - 1000)
        .map((f) => {
          let fee = 0;
          let feeCoin = p.marginCoin;
          try {
            const fd = JSON.parse(f.fees) as { feeCoin: string; fee: string }[];
            fee = fd.reduce((s, x) => s + Math.abs(num(x.fee)), 0);
            feeCoin = fd[0]?.feeCoin ?? feeCoin;
          } catch {
            /* ignore */
          }
          return {
            orderId: f.order_id,
            time: f.created_time,
            side: f.side,
            tradeSide: f.trade_side,
            qty: f.qty,
            price: f.price,
            fee,
            feeCoin,
            pnl: f.exec_pnl,
          };
        })
        .sort((a, b) => b.time - a.time);
      return {
        category: p.category,
        symbol: p.symbol,
        posSide: p.posSide,
        marginCoin: p.marginCoin,
        marginMode: p.marginMode,
        leverage: num(p.leverage),
        openedAt: opened,
        size: num(p.total),
        avgPrice: num(p.avgPrice),
        markPrice: num(p.markPrice),
        liquidationPrice: num(p.liquidationPrice),
        margin: num(p.positionBalance),
        unrealisedPnl: num(p.unrealisedPnl),
        pnlPct: num(p.profitRate),
        realisedPnl: num(p.curRealisedPnl),
        funding: num(p.totalFunding),
        operations: ops,
      };
    });
}

// ---------------- Earn ----------------

function buildEarn(list: SavingsAsset[], prices: PriceBook): EarnHolding[] {
  return list
    .filter((e) => num(e.holdAmount) > 0)
    .map((e) => {
      const p = prices.usd(e.productCoin);
      const apy = e.apy?.length ? num(e.apy[e.apy.length - 1].currentApy) : null;
      const interestPrice = prices.usd(e.interestCoin);
      return {
        coin: e.productCoin,
        periodType: e.periodType,
        period: e.period || null,
        amount: num(e.holdAmount),
        totalProfit: num(e.totalProfit),
        lastProfit: num(e.lastProfit),
        apy,
        valueUsd: p != null ? num(e.holdAmount) * p : null,
        profitUsd: interestPrice != null ? num(e.totalProfit) * interestPrice : null,
        holdDays: e.holdDays ? num(e.holdDays) : null,
      };
    });
}

// ---------------- Orquestación ----------------

export async function buildPortfolio(): Promise<Portfolio> {
  const warnings: Warning[] = [];

  const ORDER_CATEGORIES: Category[] = ['SPOT', 'MARGIN', ...FUTURES_CATEGORIES];
  const ordersP = Promise.all([
    safe('src_openOrders', getOpenOrders(), warnings, []),
    ...ORDER_CATEGORIES.map((c) => safe('src_strategyOrders', getStrategyOrders(c), warnings, [] as StrategyOrder[], { cat: c })),
  ]);
  const [assets, funding, flexible, fixed, spotTickers, ...positionsByCat] = await Promise.all([
    safe('src_accountUta', getAccountAssets(), warnings, null),
    safe('src_accountFunding', getFundingAssets(), warnings, []),
    safe('src_earnFlexible', getSavingsAssets('flexible'), warnings, []),
    safe('src_earnFixed', getSavingsAssets('fixed'), warnings, []),
    safe('src_spotPrices', getTickers('SPOT'), warnings, []),
    ...FUTURES_CATEGORIES.map((c) => safe('src_positions', getPositions(c).then((d) => d?.list ?? []), warnings, [] as Position[], { cat: c })),
  ]);

  const prices = new PriceBook(spotTickers);
  const earnRaw = [...flexible, ...fixed];

  const balances = new Map<string, { trading: number; funding: number; earn: number }>();
  const names = new Map<string, string>();
  const bump = (coin: string, k: 'trading' | 'funding' | 'earn', v: number) => {
    const key = coin.toUpperCase();
    names.set(key, coin);
    const b = balances.get(key) ?? { trading: 0, funding: 0, earn: 0 };
    b[k] += v;
    balances.set(key, b);
  };
  for (const a of assets?.assets ?? []) bump(a.coin, 'trading', num(a.equity));
  for (const f of funding ?? []) bump(f.coin, 'funding', num(f.balance));
  for (const e of earnRaw) bump(e.productCoin, 'earn', num(e.holdAmount));

  const spotFills = loadFills(['SPOT']);
  const futFills = loadFills(FUTURES_CATEGORIES);
  const fundingRows = loadFundingTrades();
  const { orders: fOrders, unmatched } = fundingOrders(fundingRows);
  if (unmatched > 0) {
    warnings.push({ code: 'w_unmatchedFunding', params: { n: unmatched } });
  }

  const spot = buildSpot([...aggregateOrders(spotFills), ...fOrders], prices, balances, names);
  const futures = buildFutures(positionsByCat.flat(), futFills);
  const earn = buildEarn(earnRaw, prices);

  const [openOrders, ...strategyByCat] = await ordersP;
  const strategyOrders = strategyByCat.flat();
  const historyRows = loadOrderHistory(ORDER_HISTORY_LIMIT);
  // Precios de futuros solo si hay órdenes de futuros
  const futCats = [...new Set([...openOrders, ...strategyOrders, ...historyRows].map((o) => o.category).filter((c) => FUTURES_CATEGORIES.includes(c)))];
  const futTickers = new Map<string, Ticker>();
  for (const list of await Promise.all(futCats.map((c) => safe('src_futuresPrices', getTickers(c), warnings, [] as Ticker[], { cat: c })))) {
    for (const t of list) futTickers.set(t.symbol.toUpperCase(), t);
  }
  const orders = buildOrders(openOrders, strategyOrders, { prices, futTickers, spot, futures });
  const orderHistory = buildOrderHistory(historyRows, { prices, futTickers, spot });

  let stablesUsd = 0;
  for (const [coin, b] of balances) if (USD_STABLES.has(coin)) stablesUsd += b.trading + b.funding + b.earn;

  const open = spot.filter((s) => !s.closed);
  const sum = (xs: (number | null)[]) => xs.reduce<number>((s, x) => s + (x ?? 0), 0);
  const ratio = (a: number, b: number) => (b > EPS ? a / b : null);
  const openCostAvg = sum(open.map((s) => (s.avg.pnlUsd != null ? s.avg.costUsd : 0)));
  const openCostFifo = sum(open.map((s) => (s.fifo.pnlUsd != null ? s.fifo.costUsd : 0)));
  const soldCostAvg = sum(spot.map((s) => s.avg.realizedCostUsd));
  const soldCostFifo = sum(spot.map((s) => s.fifo.realizedCostUsd));
  const futuresMargin = sum(futures.map((f) => f.margin));

  const fundingUsd = sum((funding ?? []).map((f) => (prices.usd(f.coin) ?? 0) * num(f.balance)));
  const earnValueUsd = sum(earn.map((e) => e.valueUsd));
  const tradingEquityUsd = assets ? num(assets.accountEquity) : null;

  if (spotFills.length === 0 && fundingRows.length === 0) {
    warnings.push({ code: 'w_noHistory' });
  }

  return {
    updatedAt: Date.now(),
    summary: {
      totalUsd: tradingEquityUsd != null ? tradingEquityUsd + fundingUsd + earnValueUsd : null,
      tradingEquityUsd,
      spotValueUsd: sum(open.map((s) => s.valueUsd)),
      spotUnrealisedAvgUsd: sum(open.map((s) => s.avg.pnlUsd)),
      spotUnrealisedFifoUsd: sum(open.map((s) => s.fifo.pnlUsd)),
      spotRealisedAvgUsd: sum(spot.map((s) => s.avg.realizedUsd)),
      spotRealisedFifoUsd: sum(spot.map((s) => s.fifo.realizedUsd)),
      spotUnrealisedAvgPct: ratio(sum(open.map((s) => s.avg.pnlUsd)), openCostAvg),
      spotUnrealisedFifoPct: ratio(sum(open.map((s) => s.fifo.pnlUsd)), openCostFifo),
      spotRealisedAvgPct: ratio(sum(spot.map((s) => s.avg.realizedUsd)), soldCostAvg),
      spotRealisedFifoPct: ratio(sum(spot.map((s) => s.fifo.realizedUsd)), soldCostFifo),
      futuresUnrealisedPct: ratio(sum(futures.map((f) => f.unrealisedPnl)), futuresMargin),
      spotOpenCostAvgUsd: openCostAvg,
      spotOpenCostFifoUsd: openCostFifo,
      spotSoldCostAvgUsd: soldCostAvg,
      spotSoldCostFifoUsd: soldCostFifo,
      futuresMarginUsd: futuresMargin,
      futuresUnrealisedUsd: sum(futures.map((f) => f.unrealisedPnl)),
      earnValueUsd,
      earnProfitUsd: sum(earn.map((e) => e.profitUsd)),
      stablesUsd,
    },
    spot,
    futures,
    earn,
    orders,
    orderHistory,
    warnings,
  };
}
