/**
 * Base de datos local SQLite (archivo data/portfolio.db) usando el módulo nativo node:sqlite.
 * Guarda el historial de ejecuciones (fills) para no perderlo cuando sale de la ventana de 90 días de la API.
 */
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import type { Category, Fill, FundingRecord } from './bitget.js';

mkdirSync(path.dirname(config.dbPath), { recursive: true });

export const db = new DatabaseSync(config.dbPath);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS fills (
    exec_id      TEXT PRIMARY KEY,
    order_id     TEXT NOT NULL,
    category     TEXT NOT NULL,
    symbol       TEXT NOT NULL,
    side         TEXT NOT NULL,
    order_type   TEXT,
    trade_side   TEXT,
    price        REAL NOT NULL,
    qty          REAL NOT NULL,
    value        REAL NOT NULL,
    fees         TEXT NOT NULL,
    exec_pnl     REAL,
    created_time INTEGER NOT NULL,
    raw          TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_fills_cat_symbol ON fills(category, symbol, created_time);
  CREATE TABLE IF NOT EXISTS funding_records (
    id         TEXT PRIMARY KEY,
    coin       TEXT NOT NULL,
    group_type TEXT NOT NULL,
    type       TEXT NOT NULL,
    amount     REAL NOT NULL,
    balance    REAL,
    ts         INTEGER NOT NULL,
    raw        TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_funding_ts ON funding_records(ts);
  CREATE TABLE IF NOT EXISTS sync_state (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

const insertFill = db.prepare(`
  INSERT INTO fills (exec_id, order_id, category, symbol, side, order_type, trade_side, price, qty, value, fees, exec_pnl, created_time, raw)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(exec_id) DO NOTHING
`);

/** Inserta fills; devuelve cuántos eran nuevos. */
export function saveFills(fills: Fill[], fallbackCategory: Category): number {
  let added = 0;
  db.exec('BEGIN');
  try {
    for (const f of fills) {
      const r = insertFill.run(
        f.execId,
        f.orderId,
        f.category || fallbackCategory,
        f.symbol,
        f.side,
        f.orderType ?? null,
        f.tradeSide ?? null,
        Number(f.execPrice),
        Number(f.execQty),
        Number(f.execValue),
        JSON.stringify(f.feeDetail ?? []),
        f.execPnl != null && f.execPnl !== '' ? Number(f.execPnl) : null,
        Number(f.createdTime),
        JSON.stringify(f),
      );
      added += Number(r.changes);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return added;
}

export interface FillRow {
  exec_id: string;
  order_id: string;
  category: Category;
  symbol: string;
  side: 'buy' | 'sell';
  order_type: string | null;
  trade_side: string | null;
  price: number;
  qty: number;
  value: number;
  fees: string;
  exec_pnl: number | null;
  created_time: number;
}

export function loadFills(categories: Category[]): FillRow[] {
  const placeholders = categories.map(() => '?').join(',');
  return db
    .prepare(
      `SELECT exec_id, order_id, category, symbol, side, order_type, trade_side, price, qty, value, fees, exec_pnl, created_time
       FROM fills WHERE category IN (${placeholders}) ORDER BY created_time ASC, exec_id ASC`,
    )
    .all(...categories) as unknown as FillRow[];
}

export function countFills(): number {
  const a = db.prepare('SELECT COUNT(*) AS n FROM fills').get() as { n: number };
  const b = db.prepare('SELECT COUNT(*) AS n FROM funding_records').get() as { n: number };
  return Number(a.n) + Number(b.n);
}

const insertFunding = db.prepare(`
  INSERT INTO funding_records (id, coin, group_type, type, amount, balance, ts, raw)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO NOTHING
`);

export function saveFundingRecords(list: FundingRecord[]): number {
  let added = 0;
  db.exec('BEGIN');
  try {
    for (const r of list) {
      const res = insertFunding.run(
        r.id,
        r.coin,
        r.groupType ?? '',
        r.type ?? '',
        Number(r.amount),
        r.balance != null ? Number(r.balance) : null,
        Number(r.ts),
        JSON.stringify(r),
      );
      added += Number(res.changes);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return added;
}

export interface FundingRow {
  id: string;
  coin: string;
  group_type: string;
  type: string;
  amount: number;
  ts: number;
}

export function loadFundingTrades(): FundingRow[] {
  return db
    .prepare(
      `SELECT id, coin, group_type, type, amount, ts FROM funding_records
       WHERE group_type IN ('transaction', 'ipo_prime') ORDER BY ts ASC, id ASC`,
    )
    .all() as unknown as FundingRow[];
}

export function getState(key: string): string | undefined {
  const r = db.prepare('SELECT value FROM sync_state WHERE key = ?').get(key) as { value: string } | undefined;
  return r?.value;
}

export function setState(key: string, value: string): void {
  db.prepare('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(
    key,
    value,
  );
}
