/**
 * Diagnóstico: verifica que la API key funcione y qué permisos tiene, sin mostrar secretos.
 * Uso: npm run check
 */
import { missingCredentials } from './config.js';
import { getAccountAssets, getFills, getPositions, getSavingsAssets, getTickers, BitgetError } from './bitget.js';

const missing = missingCredentials();
if (missing.length) {
  console.error(`✗ Faltan variables en .env: ${missing.join(', ')}`);
  process.exit(1);
}

async function step(name: string, fn: () => Promise<string>) {
  try {
    console.log(`✓ ${name}: ${await fn()}`);
  } catch (e) {
    const msg = e instanceof BitgetError ? `[${e.code}] ${e.message}` : String(e);
    console.log(`✗ ${name}: ${msg}`);
  }
}

await step('Precios públicos (SPOT)', async () => `${(await getTickers('SPOT')).length} pares`);
await step('Saldos cuenta UTA', async () => {
  const a = await getAccountAssets();
  return `${a.assets.length} monedas con saldo`;
});
await step('Historial de fills SPOT (últimos 29 días)', async () => {
  const now = Date.now();
  const p = await getFills({ category: 'SPOT', startTime: now - 29 * 86400000, endTime: now });
  const n = p?.list?.length ?? 0;
  return n ? `${n} fills en la primera página` : 'OK, sin compras en los últimos 29 días';
});
await step('Posiciones USDT-FUTURES', async () => `${(await getPositions('USDT-FUTURES')).list?.length ?? 0} posiciones`);
await step('Earn flexible', async () => `${(await getSavingsAssets('flexible')).length} productos`);
