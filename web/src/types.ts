// Espejo de los tipos que devuelve el backend (server/src/portfolio.ts)

export interface Operation {
  orderId: string;
  side: 'buy' | 'sell';
  symbol: string;
  quote: string;
  time: number;
  qty: number;
  grossQty: number;
  price: number;
  priceUsd: number;
  valueUsd: number;
  feeUsd: number;
  approxUsd: boolean;
  source: 'spot' | 'funding' | 'ipo';
  remainingQty?: number;
  pnlUsd?: number;
  pnlPct?: number;
  realizedFifoUsd?: number;
  realizedAvgUsd?: number;
  execPriceUsd: number;
  changeSincePct: number | null;
  vsPrevPct: number | null;
  vsPrevPrice: number | null;
}

export interface LastOp {
  time: number;
  priceUsd: number;
  qty: number;
  changeSincePct: number | null;
}

export interface CostMethod {
  price: number | null;
  costUsd: number;
  pnlUsd: number | null;
  pnlPct: number | null;
  realizedUsd: number;
  realizedCostUsd: number;
  realizedPct: number | null;
}

export interface SpotHolding {
  coin: string;
  symbol: string;
  firstBuy: number | null;
  lastBuy: number | null;
  lastBuyOp: LastOp | null;
  lastSellOp: LastOp | null;
  accountQty: number;
  accountBreakdown: { trading: number; funding: number; earn: number };
  trackedQty: number;
  untrackedQty: number;
  price: number | null;
  change24h: number | null;
  valueUsd: number | null;
  avg: CostMethod;
  fifo: CostMethod;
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

export interface Warning {
  code: string;
  params?: Record<string, string | number>;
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
    spotUnrealisedAvgPct: number | null;
    spotUnrealisedFifoPct: number | null;
    spotRealisedAvgPct: number | null;
    spotRealisedFifoPct: number | null;
    futuresUnrealisedPct: number | null;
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
  orders: OpenOrder[];
  orderHistory: ClosedOrder[];
  warnings: Warning[];
}

export interface SyncStatus {
  running: boolean;
  totalStored: number;
  lastResult: {
    startedAt: number;
    finishedAt: number;
    added: number;
    totalStored: number;
    perCategory: Record<string, { added: number; error?: string }>;
  } | null;
}

export type CostView = 'avg' | 'fifo' | 'both';

/** Un gráfico en el workspace */
export interface ChartWindow {
  id: string;
  tvSymbol: string; // ej. BITGET:BTCUSDT o BITGET:BTCUSDT.P
  title: string; // ej. rIONQ o BTCUSDT
  kind: 'spot' | 'underlying' | 'perp';
  /** @deprecated ventanas guardadas antes del soporte de idiomas */
  label?: string;
  bitgetUrl: string;
}

export type OrderKind = 'limit' | 'market' | 'tp' | 'sl' | 'trigger' | 'trailing' | 'other';
export interface OpenOrder {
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
  targetPrice: number;
  targetUsd: number | null;
  currentPrice: number | null;
  distancePct: number | null;
  valueUsd: number | null;
  refType: 'avgCost' | 'lastSell' | 'entry' | null;
  refUsd: number | null;
  targetVsRefPct: number | null;
  pnlAtTargetUsd: number | null;
  progressPct: number | null;
  coversPct: number | null;
}

export type ClosedStatus = 'filled' | 'cancelled' | 'partial' | 'other';
export interface ClosedOrder {
  id: string;
  category: string;
  market: 'spot' | 'futures';
  symbol: string;
  coin: string;
  quote: string;
  side: 'buy' | 'sell';
  kind: OrderKind;
  status: ClosedStatus;
  rawStatus: string;
  cancelReason: string | null;
  orderPrice: number;
  avgPrice: number | null;
  qty: number;
  filledQty: number;
  createdTime: number;
  closedTime: number;
  currentPrice: number | null;
  distancePct: number | null;
}

export interface RecoverySettings {
  lostDeposited: number;
  lostWithdrawn: number;
  lostRemaining: number;
  monthlyGoal: number;
  projectedMonthlyRate: number;
}
export interface RecoveryPoint {
  day: string;
  contributionsUsd: number;
  recoveredUsd: number;
  equityUsd: number | null;
  unrealizedUsd: number | null;
  consolidatedUsd: number | null;
}
export interface Recovery {
  settings: RecoverySettings;
  configured: boolean;
  lossUsd: number;
  recovered: { spotUsd: number; futuresUsd: number; earnUsd: number; totalUsd: number };
  remainingUsd: number;
  recoveredPct: number | null;
  unrealizedUsd: number;
  consolidatedUsd: number;
  consolidatedPct: number | null;
  remainingConsolidatedUsd: number;
  equityUsd: number | null;
  contributions: { depositsUsd: number; withdrawalsUsd: number; netUsd: number; since: number | null; unpricedCoins: string[] };
  totalGainUsd: number | null;
  months: { month: string; depositsUsd: number; withdrawalsUsd: number; netUsd: number }[];
  series: RecoveryPoint[];
}
