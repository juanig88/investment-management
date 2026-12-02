/**
 * Sincroniza el historial de fills de Bitget a SQLite.
 * Restricciones de /api/v3/trade/fills (doc UTA): ventana de acceso 90 días, cada consulta máx. 30 días,
 * paginación por cursor, límite 100 por página, 20 req/s.
 */
import { getFills, getFundingRecords, getHistoryOrders, type Category, BitgetError } from './bitget.js';
import { saveFills, saveFundingRecords, saveOrderHistory, getState, setState, countFills } from './db.js';

const DAY = 24 * 60 * 60 * 1000;
const ACCESS_WINDOW = 89 * DAY; // margen bajo los 90 días
const MAX_SPAN = 29 * DAY; // margen bajo los 30 días
const OVERLAP = 2 * 60 * 60 * 1000; // re-lee 2h para no perder fills en el borde

export const SYNC_CATEGORIES: Category[] = ['SPOT', 'MARGIN', 'USDT-FUTURES', 'COIN-FUTURES', 'USDC-FUTURES'];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface SyncResult {
  startedAt: number;
  finishedAt: number;
  added: number;
  totalStored: number;
  perCategory: Record<string, { added: number; error?: string }>;
}

let running: Promise<SyncResult> | null = null;
let lastResult: SyncResult | null = null;

export function syncStatus() {
  return { running: running !== null, lastResult, totalStored: countFills() };
}

async function syncCategory(category: Category, now: number): Promise<number> {
  const key = `fills_synced_until:${category}`;
  const last = Number(getState(key) ?? 0);
  let start = Math.max(now - ACCESS_WINDOW, last ? last - OVERLAP : 0);
  let added = 0;

  while (start < now) {
    const end = Math.min(start + MAX_SPAN, now);
    let cursor: string | undefined;
    for (let page = 0; page < 500; page++) {
      const data = await getFills({ category, startTime: start, endTime: end, cursor });
      const list = data?.list ?? [];
      added += saveFills(list, category);
      if (list.length < 100 || !data.cursor || data.cursor === cursor) break;
      cursor = data.cursor;
      await sleep(80);
    }
    start = end;
    await sleep(80);
  }
  setState(key, String(now));
  return added;
}

/** Compras/ventas rápidas, convert e IPO Prime se registran en la cuenta Funding, no como fills. */
async function syncFunding(now: number): Promise<number> {
  const key = 'funding_synced_until';
  const last = Number(getState(key) ?? 0);
  let start = Math.max(now - ACCESS_WINDOW, last ? last - OVERLAP : 0);
  let added = 0;
  while (start < now) {
    const end = Math.min(start + MAX_SPAN, now);
    let cursor: string | undefined;
    for (let page = 0; page < 500; page++) {
      const data = await getFundingRecords({ startTime: start, endTime: end, cursor });
      const list = data?.list ?? [];
      added += saveFundingRecords(list);
      if (list.length < 100 || !data.cursor || data.cursor === cursor) break;
      cursor = data.cursor;
      await sleep(150);
    }
    start = end;
    await sleep(150);
  }
  setState(key, String(now));
  return added;
}

/** Órdenes cerradas (canceladas o ejecutadas). La API filtra por fecha de cierre: el corte incremental no pierde órdenes viejas. */
async function syncOrders(category: Category, now: number): Promise<number> {
  const key = `orders_synced_until:${category}`;
  const last = Number(getState(key) ?? 0);
  let start = Math.max(now - ACCESS_WINDOW, last ? last - OVERLAP : 0);
  let changed = 0;
  while (start < now) {
    const end = Math.min(start + MAX_SPAN, now);
    let cursor: string | undefined;
    for (let page = 0; page < 500; page++) {
      const data = await getHistoryOrders({ category, startTime: start, endTime: end, cursor });
      const list = data?.list ?? [];
      changed += saveOrderHistory(list, category);
      if (list.length < 100 || !data.cursor || data.cursor === cursor) break;
      cursor = data.cursor;
      await sleep(80);
    }
    start = end;
    await sleep(80);
  }
  setState(key, String(now));
  return changed;
}

export function runSync(): Promise<SyncResult> {
  if (running) return running;
  running = (async () => {
    const startedAt = Date.now();
    const perCategory: SyncResult['perCategory'] = {};
    let added = 0;
    try {
      const n = await syncFunding(startedAt);
      perCategory.FUNDING = { added: n };
      added += n;
    } catch (e) {
      perCategory.FUNDING = { added: 0, error: e instanceof BitgetError ? e.message : String(e) };
    }
    for (const cat of SYNC_CATEGORIES) {
      try {
        const n = await syncCategory(cat, startedAt);
        perCategory[cat] = { added: n };
        added += n;
      } catch (e) {
        const msg = e instanceof BitgetError ? e.message : String(e);
        perCategory[cat] = { added: 0, error: msg };
      }
    }
    // Las órdenes no suman a `added`/`totalStored`: esos contadores son de operaciones ejecutadas.
    for (const cat of SYNC_CATEGORIES) {
      const name = `ORDERS ${cat}`;
      try {
        perCategory[name] = { added: await syncOrders(cat, startedAt) };
      } catch (e) {
        perCategory[name] = { added: 0, error: e instanceof BitgetError ? e.message : String(e) };
      }
    }
    lastResult = { startedAt, finishedAt: Date.now(), added, totalStored: countFills(), perCategory };
    return lastResult;
  })().finally(() => {
    running = null;
  });
  return running;
}
