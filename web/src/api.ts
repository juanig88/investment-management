import type { Portfolio, Recovery, RecoverySettings, SyncStatus, Warning } from './types';

/** Error del backend: puede traer un código traducible (ver i18n.tsx). */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly warning?: Warning,
  ) {
    super(message);
  }
}

async function json<T>(res: Response): Promise<T> {
  const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string; params?: Record<string, string | number> };
  if (!res.ok) {
    throw new ApiError(body.error ?? `HTTP ${res.status}`, body.code ? { code: body.code, params: body.params } : undefined);
  }
  return body as T;
}

export const fetchPortfolio = () => fetch('/api/portfolio').then((r) => json<Portfolio>(r));
export const fetchSyncStatus = () => fetch('/api/sync').then((r) => json<SyncStatus>(r));
export const triggerSync = () => fetch('/api/sync', { method: 'POST' }).then((r) => json<SyncStatus['lastResult']>(r));
export const fetchRecovery = () => fetch('/api/recovery').then((r) => json<Recovery>(r));
export const saveRecoverySettings = (s: Partial<RecoverySettings>) =>
  fetch('/api/recovery/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(s) }).then((r) =>
    json<RecoverySettings>(r),
  );
