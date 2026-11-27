import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(here, '..', '..');

const envPath = path.join(ROOT_DIR, '.env');
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

function num(v: string | undefined, def: number): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : def;
}

export const config = {
  apiKey: process.env.BITGET_API_KEY ?? '',
  apiSecret: process.env.BITGET_API_SECRET ?? '',
  passphrase: process.env.BITGET_API_PASSPHRASE ?? '',
  port: num(process.env.PORT, 3001),
  syncIntervalMinutes: num(process.env.SYNC_INTERVAL_MINUTES, 10),
  dbPath: path.join(ROOT_DIR, 'data', 'portfolio.db'),
};

export function missingCredentials(): string[] {
  const missing: string[] = [];
  if (!config.apiKey) missing.push('BITGET_API_KEY');
  if (!config.apiSecret) missing.push('BITGET_API_SECRET');
  if (!config.passphrase) missing.push('BITGET_API_PASSPHRASE');
  return missing;
}
