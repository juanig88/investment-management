/**
 * Cliente mínimo (solo lectura) para la API v3 de Bitget — cuenta Unificada (UTA).
 * Firma según la doc oficial (docs/uta/quick-start):
 *   prehash = timestamp + METHOD + requestPath + ("?" + queryString si hay) + body
 *   ACCESS-SIGN = base64(HMAC_SHA256(secret, prehash))
 */
import crypto from 'node:crypto';
import { config, missingCredentials } from './config.js';

const BASE_URL = 'https://api.bitget.com';

type Params = Record<string, string | number | undefined | null>;

interface BitgetEnvelope<T> {
  code: string;
  msg: string;
  requestTime: number;
  data: T;
}

export class BitgetError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly path: string,
    public readonly httpStatus?: number,
  ) {
    super(`Bitget ${path} → [${code}] ${message}`);
  }
}

function buildQuery(params: Params = {}): string {
  const usp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    usp.append(k, String(v));
  }
  return usp.toString();
}

function sign(timestamp: string, method: string, requestPath: string, query: string, body = ''): string {
  const prehash = timestamp + method.toUpperCase() + requestPath + (query ? `?${query}` : '') + body;
  return crypto.createHmac('sha256', config.apiSecret).update(prehash).digest('base64');
}

async function request<T>(path: string, params: Params, isPrivate: boolean): Promise<T> {
  const query = buildQuery(params);
  const url = `${BASE_URL}${path}${query ? `?${query}` : ''}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    locale: 'en-US',
  };

  if (isPrivate) {
    const missing = missingCredentials();
    if (missing.length) {
      throw new BitgetError('NO_CREDENTIALS', `Faltan variables en .env: ${missing.join(', ')}`, path);
    }
    const ts = Date.now().toString();
    headers['ACCESS-KEY'] = config.apiKey;
    headers['ACCESS-PASSPHRASE'] = config.passphrase;
    headers['ACCESS-TIMESTAMP'] = ts;
    headers['ACCESS-SIGN'] = sign(ts, 'GET', path, query);
  }

  const res = await fetch(url, { method: 'GET', headers, signal: AbortSignal.timeout(15_000) });
  const text = await res.text();
  let json: BitgetEnvelope<T>;
  try {
    json = JSON.parse(text) as BitgetEnvelope<T>;
  } catch {
    throw new BitgetError(String(res.status), `Respuesta no JSON: ${text.slice(0, 200)}`, path, res.status);
  }
  if (!res.ok || json.code !== '00000') {
    throw new BitgetError(json.code ?? String(res.status), json.msg ?? res.statusText, path, res.status);
  }
  return json.data;
}

export const privateGet = <T>(path: string, params: Params = {}) => request<T>(path, params, true);
export const publicGet = <T>(path: string, params: Params = {}) => request<T>(path, params, false);

// ---------- Tipos de respuesta (campos verificados en docs UTA) ----------

export type Category = 'SPOT' | 'MARGIN' | 'USDT-FUTURES' | 'COIN-FUTURES' | 'USDC-FUTURES';
export const FUTURES_CATEGORIES: Category[] = ['USDT-FUTURES', 'COIN-FUTURES', 'USDC-FUTURES'];

export interface AccountAsset {
  coin: string;
  equity: string;
  usdValue: string;
  balance: string;
  available: string;
  locked: string;
  debt: string;
}
export interface AccountAssets {
  accountEquity: string;
  usdtEquity: string;
  unrealisedPnl: string;
  assets: AccountAsset[];
}

export interface FundingAsset {
  coin: string;
  balance: string;
  available: string;
  frozen: string;
}

export interface Fill {
  execId: string;
  orderId: string;
  category: Category;
  symbol: string;
  orderType: string;
  side: 'buy' | 'sell';
  execPrice: string;
  execQty: string;
  execValue: string;
  tradeSide?: string;
  feeDetail?: { feeCoin: string; fee: string }[];
  createdTime: string;
  execPnl?: string;
}
export interface FillsPage {
  list: Fill[];
  cursor?: string;
}

export interface Position {
  category: Category;
  symbol: string;
  marginCoin: string;
  posSide: 'long' | 'short';
  total: string;
  leverage: string;
  avgPrice: string;
  markPrice: string;
  unrealisedPnl: string;
  curRealisedPnl: string;
  profitRate: string;
  liquidationPrice: string;
  marginMode: string;
  positionBalance: string;
  totalFunding: string;
  openFeeTotal: string;
  createdTime: string;
}

export interface Ticker {
  symbol: string;
  category: string;
  lastPrice: string;
  price24hPcnt: string;
  markPrice?: string;
}

export interface SavingsAsset {
  productId: string;
  orderId?: string;
  productCoin: string;
  interestCoin: string;
  periodType: 'flexible' | 'fixed';
  period?: string;
  holdAmount: string;
  lastProfit: string;
  totalProfit: string;
  holdDays?: string;
  status: string;
  apy?: { rateLevel: string; currentApy: string }[];
}

// ---------- Endpoints ----------

export const getAccountAssets = () => privateGet<AccountAssets>('/api/v3/account/assets');
export const getFundingAssets = () => privateGet<FundingAsset[]>('/api/v3/account/funding-assets');

export const getFills = (p: { category?: Category; startTime?: number; endTime?: number; cursor?: string; limit?: number }) =>
  privateGet<FillsPage>('/api/v3/trade/fills', { ...p, limit: p.limit ?? 100 });

/** Registros de la cuenta Funding (doc UTA: ventana 90 días, máx. 30 días por consulta, cursor, 10 req/s). */
export interface FundingRecord {
  id: string;
  coin: string;
  groupType: string;
  type: string;
  amount: string;
  balance: string;
  ts: string;
}
export const getFundingRecords = (p: { startTime?: number; endTime?: number; cursor?: string }) =>
  privateGet<{ list: FundingRecord[] | null; cursor?: string }>('/api/v3/account/funding-financial-records', {
    ...p,
    limit: 100,
  });

export const getPositions =(category: Category) =>
  privateGet<{ list: Position[] }>('/api/v3/position/current-position', { category });

export const getTickers = (category: Category) => publicGet<Ticker[]>('/api/v3/market/tickers', { category });

export async function getSavingsAssets(periodType: 'flexible' | 'fixed'): Promise<SavingsAsset[]> {
  const out: SavingsAsset[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 20; i++) {
    const data = await privateGet<{ resultList: SavingsAsset[]; endId?: string }>('/api/v3/earn/savings/assets', {
      periodType,
      limit: 100,
      cursor,
    });
    out.push(...(data.resultList ?? []));
    if (!data.endId || (data.resultList ?? []).length < 100) break;
    cursor = data.endId;
  }
  return out;
}

/** Órdenes abiertas (doc UTA: GET /api/v3/trade/unfilled-orders; category opcional, cursor, máx. 100). */
export interface OpenOrder {
  orderId: string;
  category: Category;
  symbol: string;
  orderType: string;
  side: 'buy' | 'sell';
  price: string;
  qty: string;
  amount?: string;
  cumExecQty: string;
  avgPrice: string;
  orderStatus: string;
  timeInForce?: string;
  posSide?: string;
  reduceOnly?: string;
  takeProfit?: string | null;
  stopLoss?: string | null;
  createdTime: string;
}
export async function getOpenOrders(): Promise<OpenOrder[]> {
  const out: OpenOrder[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 10; i++) {
    const d = await privateGet<{ list: OpenOrder[] | null; cursor?: string | null }>('/api/v3/trade/unfilled-orders', { limit: 100, cursor });
    const list = d?.list ?? [];
    out.push(...list);
    if (list.length < 100 || !d.cursor) break;
    cursor = d.cursor;
  }
  return out;
}

/**
 * Historial de órdenes cerradas (ejecutadas o canceladas). category es obligatorio.
 * startTime/endTime filtran por updatedTime (verificado con datos reales), o sea por fecha de cierre y no de creación.
 */
export interface HistoryOrder extends OpenOrder {
  updatedTime: string;
  cancelReason?: string | null;
}
export const getHistoryOrders = (p: { category: Category; startTime: number; endTime: number; cursor?: string }) =>
  privateGet<{ list: HistoryOrder[] | null; cursor?: string | null }>('/api/v3/trade/history-orders', { ...p, limit: 100 });

/** Órdenes estratégicas pendientes: TP/SL, trigger, OCO, trailing… (GET /api/v3/trade/unfilled-strategy-orders; category requerido). */
export interface StrategyOrder {
  orderId: string;
  category: Category;
  symbol: string;
  qty: string;
  side: 'buy' | 'sell';
  posSide?: string;
  status: string;
  type: string;
  createdTime: string;
  takeProfit?: string | null;
  stopLoss?: string | null;
  tpLimitPrice?: string | null;
  slLimitPrice?: string | null;
  triggerPrice?: string | null;
  triggerOrderPrice?: string | null;
}
export const getStrategyOrders = (category: Category) =>
  privateGet<StrategyOrder[] | null>('/api/v3/trade/unfilled-strategy-orders', { category }).then((d) => d ?? []);
