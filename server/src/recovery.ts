/**
 * Recuperación de una pérdida previa (ej. otro broker): cuánto se recuperó con ganancias realizadas e intereses,
 * cuánto dinero nuevo se aportó y cómo evoluciona la cartera.
 * Los datos de la pérdida son personales: se guardan en la base local (data/, fuera de git), nunca en el código.
 */
import { db, getSetting, loadFills, loadTransfers, setSetting } from './db.js';
import { FUTURES_CATEGORIES } from './bitget.js';
import type { Portfolio } from './portfolio.js';

export interface RecoverySettings {
  /** Lo que depositaste en la cuenta donde perdiste */
  lostDeposited: number;
  /** Lo que llegaste a retirar de esa cuenta */
  lostWithdrawn: number;
  /** Saldo que quedó en esa cuenta */
  lostRemaining: number;
  /** Aporte mensual que te proponés */
  monthlyGoal: number;
  /** Rendimiento mensual supuesto para la proyección (fracción: 0.01 = 1 %) */
  projectedMonthlyRate: number;
}

const DEFAULTS: RecoverySettings = { lostDeposited: 0, lostWithdrawn: 0, lostRemaining: 0, monthlyGoal: 150, projectedMonthlyRate: 0.01 };
const KEY = 'recovery';

export function getRecoverySettings(): RecoverySettings {
  const raw = getSetting(KEY);
  if (!raw) return { ...DEFAULTS };
  try {
    return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<RecoverySettings>) };
  } catch {
    return { ...DEFAULTS };
  }
}

/** Valida y guarda; devuelve los ajustes resultantes o un error legible. */
export function saveRecoverySettings(input: unknown): RecoverySettings | { error: string } {
  if (!input || typeof input !== 'object') return { error: 'body must be an object' };
  const merged: Record<string, number> = { ...getRecoverySettings() };
  for (const k of Object.keys(DEFAULTS) as (keyof RecoverySettings)[]) {
    const v = (input as Record<string, unknown>)[k];
    if (v === undefined) continue;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) return { error: `${k} must be a number >= 0` };
    if (k === 'projectedMonthlyRate' && n > 1) return { error: 'projectedMonthlyRate is a fraction (0.01 = 1%)' };
    merged[k] = n;
  }
  setSetting(KEY, JSON.stringify(merged));
  return merged as unknown as RecoverySettings;
}

export interface RecoveryMonth {
  month: string; // YYYY-MM (hora local)
  depositsUsd: number;
  withdrawalsUsd: number;
  netUsd: number;
}

export interface RecoveryPoint {
  day: string; // YYYY-MM-DD
  contributionsUsd: number;
  recoveredUsd: number;
  /** Solo hay valor de cartera y ganancia no realizada en los días en que la app tomó una foto */
  equityUsd: number | null;
  unrealizedUsd: number | null;
  /** Realizado + no realizado (lo recuperado si vendieras todo ese día) */
  consolidatedUsd: number | null;
}

export interface Recovery {
  settings: RecoverySettings;
  configured: boolean;
  lossUsd: number;
  recovered: { spotUsd: number; futuresUsd: number; earnUsd: number; totalUsd: number };
  remainingUsd: number;
  recoveredPct: number | null;
  /** Ganancia no realizada: spot (FIFO, lotes con historial) + futuros abiertos */
  unrealizedUsd: number;
  /** Realizado + no realizado: lo recuperado si vendieras todo hoy */
  consolidatedUsd: number;
  consolidatedPct: number | null;
  remainingConsolidatedUsd: number;
  equityUsd: number | null;
  contributions: { depositsUsd: number; withdrawalsUsd: number; netUsd: number; since: number | null; unpricedCoins: string[] };
  /** Cartera − aportes netos (ganancia o pérdida total, realizada y no realizada) */
  totalGainUsd: number | null;
  months: RecoveryMonth[];
  series: RecoveryPoint[];
}

const STABLES = new Set(['USDT', 'USDC', 'USD1', 'USDE', 'FDUSD', 'DAI', 'TUSD', 'PYUSD', 'USD']);

const pad = (n: number) => String(n).padStart(2, '0');
const dayKey = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

db.exec(`
  CREATE TABLE IF NOT EXISTS recovery_snapshots (
    day               TEXT PRIMARY KEY,
    ts                INTEGER NOT NULL,
    equity_usd        REAL NOT NULL,
    contributions_usd REAL NOT NULL,
    recovered_usd     REAL NOT NULL
  );
`);
// Columna agregada después: las bases que ya existen la reciben con ALTER TABLE (las fotos viejas quedan en NULL)
if (!(db.prepare('PRAGMA table_info(recovery_snapshots)').all() as { name: string }[]).some((c) => c.name === 'unrealized_usd')) {
  db.exec('ALTER TABLE recovery_snapshots ADD COLUMN unrealized_usd REAL');
}
const upsertSnapshot = db.prepare(`
  INSERT INTO recovery_snapshots (day, ts, equity_usd, contributions_usd, recovered_usd, unrealized_usd) VALUES (?, ?, ?, ?, ?, ?)
  ON CONFLICT(day) DO UPDATE SET ts = excluded.ts, equity_usd = excluded.equity_usd,
    contributions_usd = excluded.contributions_usd, recovered_usd = excluded.recovered_usd, unrealized_usd = excluded.unrealized_usd
`);

/** Ganancia realizada de futuros = PnL de cierre − comisiones (en USD, monedas de margen estables). */
function futuresRealized(): { total: number; events: { ts: number; usd: number }[] } {
  const events: { ts: number; usd: number }[] = [];
  for (const f of loadFills(FUTURES_CATEGORIES)) {
    let fee = 0;
    try {
      for (const d of JSON.parse(f.fees) as { feeCoin: string; fee: string }[]) {
        if (STABLES.has(String(d.feeCoin).toUpperCase())) fee += Math.abs(Number(d.fee) || 0);
      }
    } catch {
      /* sin detalle de comisión */
    }
    const usd = (f.exec_pnl ?? 0) - fee;
    if (usd !== 0) events.push({ ts: f.created_time, usd });
  }
  return { total: events.reduce((s, e) => s + e.usd, 0), events };
}

export function buildRecovery(p: Portfolio): Recovery {
  const settings = getRecoverySettings();
  const lossUsd = Math.max(settings.lostDeposited - settings.lostWithdrawn - settings.lostRemaining, 0);
  const now = Date.now();

  // Ganancias realizadas (spot FIFO por operación, con fecha) + futuros + intereses de Earn
  const spotEvents: { ts: number; usd: number }[] = [];
  for (const h of p.spot) for (const op of h.operations) if (op.realizedFifoUsd) spotEvents.push({ ts: op.time, usd: op.realizedFifoUsd });
  const spotUsd = spotEvents.reduce((s, e) => s + e.usd, 0);
  const fut = futuresRealized();
  const earnUsd = p.summary.earnProfitUsd;
  const totalUsd = spotUsd + fut.total + earnUsd;
  // Mismo criterio que las tarjetas del dashboard (FIFO)
  const unrealizedUsd = p.summary.spotUnrealisedFifoUsd + p.summary.futuresUnrealisedUsd;
  const consolidatedUsd = totalUsd + unrealizedUsd;

  // Aportes: depósitos y retiros de Bitget (no incluye pases entre tus cuentas de Bitget)
  const priceOf = new Map(p.spot.map((s) => [s.coin.toUpperCase(), s.price]));
  const unpriced = new Set<string>();
  const flows: { ts: number; usd: number }[] = [];
  for (const r of loadTransfers()) {
    const coin = r.coin.toUpperCase();
    const px = STABLES.has(coin) ? 1 : (priceOf.get(coin) ?? null);
    if (px == null) {
      unpriced.add(r.coin);
      continue;
    }
    // amount viene con signo: + depósito, − retiro
    flows.push({ ts: r.ts, usd: r.amount * px });
  }
  flows.sort((a, b) => a.ts - b.ts);
  const depositsUsd = flows.filter((f) => f.usd > 0).reduce((s, f) => s + f.usd, 0);
  const withdrawalsUsd = -flows.filter((f) => f.usd < 0).reduce((s, f) => s + f.usd, 0);
  const netUsd = depositsUsd - withdrawalsUsd;

  const byMonth = new Map<string, RecoveryMonth>();
  for (const f of flows) {
    const month = dayKey(f.ts).slice(0, 7);
    const m = byMonth.get(month) ?? { month, depositsUsd: 0, withdrawalsUsd: 0, netUsd: 0 };
    if (f.usd > 0) m.depositsUsd += f.usd;
    else m.withdrawalsUsd -= f.usd;
    m.netUsd = m.depositsUsd - m.withdrawalsUsd;
    byMonth.set(month, m);
  }
  const thisMonth = dayKey(now).slice(0, 7);
  if (!byMonth.has(thisMonth)) byMonth.set(thisMonth, { month: thisMonth, depositsUsd: 0, withdrawalsUsd: 0, netUsd: 0 });
  const months = [...byMonth.values()].sort((a, b) => b.month.localeCompare(a.month));

  const equityUsd = p.summary.totalUsd;
  if (equityUsd != null) upsertSnapshot.run(dayKey(now), now, equityUsd, netUsd, totalUsd, unrealizedUsd);

  // Serie diaria desde el primer movimiento: aportes y realizado salen del historial; la cartera, de las fotos diarias
  const snaps = new Map(
    (db.prepare('SELECT day, equity_usd, unrealized_usd FROM recovery_snapshots').all() as { day: string; equity_usd: number; unrealized_usd: number | null }[]).map(
      (r) => [r.day, r],
    ),
  );
  const realizedEvents = [...spotEvents, ...fut.events].sort((a, b) => a.ts - b.ts);
  const firstTs = Math.min(flows[0]?.ts ?? now, realizedEvents[0]?.ts ?? now);
  const series: RecoveryPoint[] = [];
  let fi = 0;
  let ri = 0;
  let contrib = 0;
  let realized = 0;
  const start = new Date(firstTs);
  start.setHours(0, 0, 0, 0);
  for (const d = start; d.getTime() <= now; d.setDate(d.getDate() + 1)) {
    const end = new Date(d);
    end.setDate(end.getDate() + 1);
    while (fi < flows.length && flows[fi].ts < end.getTime()) contrib += flows[fi++].usd;
    while (ri < realizedEvents.length && realizedEvents[ri].ts < end.getTime()) realized += realizedEvents[ri++].usd;
    const day = dayKey(d.getTime());
    const isToday = day === dayKey(now);
    // Los intereses de Earn no tienen fecha por pago: se suman en el último punto
    const recoveredUsd = isToday ? realized + earnUsd : realized;
    const snap = snaps.get(day);
    const unrealized = snap?.unrealized_usd ?? null;
    series.push({
      day,
      contributionsUsd: contrib,
      recoveredUsd,
      equityUsd: snap?.equity_usd ?? null,
      unrealizedUsd: unrealized,
      consolidatedUsd: unrealized != null ? recoveredUsd + unrealized : null,
    });
  }

  return {
    settings,
    configured: lossUsd > 0,
    lossUsd,
    recovered: { spotUsd, futuresUsd: fut.total, earnUsd, totalUsd },
    remainingUsd: Math.max(lossUsd - totalUsd, 0),
    recoveredPct: lossUsd > 0 ? totalUsd / lossUsd : null,
    unrealizedUsd,
    consolidatedUsd,
    consolidatedPct: lossUsd > 0 ? consolidatedUsd / lossUsd : null,
    remainingConsolidatedUsd: Math.max(lossUsd - consolidatedUsd, 0),
    equityUsd,
    contributions: { depositsUsd, withdrawalsUsd, netUsd, since: flows[0]?.ts ?? null, unpricedCoins: [...unpriced] },
    totalGainUsd: equityUsd != null ? equityUsd - netUsd : null,
    months,
    series,
  };
}
