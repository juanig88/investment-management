import { getLocale } from './i18n';

const usdFmts = new Map<string, Intl.NumberFormat>();
function usdFmt(): Intl.NumberFormat {
  const loc = getLocale();
  let f = usdFmts.get(loc);
  if (!f) {
    f = new Intl.NumberFormat(loc, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
    usdFmts.set(loc, f);
  }
  return f;
}

export function usd(v: number | null | undefined, signed = false): string {
  if (v == null || !Number.isFinite(v)) return '—';
  const s = usdFmt().format(v);
  return signed && v > 0 ? `+${s}` : s;
}

/** Precio con decimales adaptativos (para monedas de valor muy bajo) */
export function price(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v) || v === 0) return '—';
  const abs = Math.abs(v);
  const digits = abs >= 1000 ? 2 : abs >= 1 ? 4 : abs >= 0.01 ? 6 : 8;
  return v.toLocaleString(getLocale(), { minimumFractionDigits: Math.min(2, digits), maximumFractionDigits: digits });
}

export function qty(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  const digits = abs >= 1000 ? 2 : abs >= 1 ? 4 : 8;
  return v.toLocaleString(getLocale(), { maximumFractionDigits: digits });
}

export function pct(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—';
  const s = (v * 100).toLocaleString(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${v > 0 ? '+' : ''}${s}%`;
}

export function date(ts: number | null | undefined, withTime = false): string {
  if (!ts) return '—';
  return new Date(ts).toLocaleString(getLocale(), {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function tone(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v) || Math.abs(v) < 1e-9) return 'text-muted';
  return v > 0 ? 'text-up' : 'text-down';
}

// ---------- Links y símbolos ----------

export function bitgetSpotUrl(symbol: string): string {
  return `https://www.bitget.com/spot/${symbol}`;
}

export function bitgetFuturesUrl(category: string, symbol: string): string {
  const seg = category === 'USDC-FUTURES' ? 'usdc' : category === 'COIN-FUTURES' ? 'coin' : 'usdt';
  return `https://www.bitget.com/futures/${seg}/${symbol}`;
}

export function tvSpot(symbol: string): string {
  return `BITGET:${symbol}`;
}

/** Acciones tokenizadas "Reality" de Bitget: rIONQ, rCRDO… (r minúscula + ticker) */
export function isReality(coin: string): boolean {
  return /^r[A-Z0-9]/.test(coin);
}

/**
 * TradingView no lista los pares Reality de Bitget (ej. RIONQUSDT),
 * así que para esas usamos la acción subyacente (IONQ) y TradingView resuelve la bolsa.
 */
export function tvForSpot(coin: string, symbol: string): { tvSymbol: string; kind: 'spot' | 'underlying' } {
  if (isReality(coin)) return { tvSymbol: coin.slice(1), kind: 'underlying' };
  return { tvSymbol: tvSpot(symbol), kind: 'spot' };
}

export function tvFutures(symbol: string): string {
  return `BITGET:${symbol}.P`;
}
