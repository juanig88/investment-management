import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, fetchPortfolio, fetchSyncStatus, triggerSync } from './api';
import type { ChartWindow, CostView, Portfolio, SyncStatus, Warning } from './types';
import Header from './components/Header';
import SummaryCards from './components/SummaryCards';
import SpotTable from './components/SpotTable';
import FuturesTable from './components/FuturesTable';
import SwingTable from './components/SwingTable';
import OrdersTable from './components/OrdersTable';
import EarnTable from './components/EarnTable';
import Workspace from './components/Workspace';
import RecoveryView from './components/RecoveryView';
import { loadJSON, saveJSON } from './storage';
import { isDictKey, useI18n, type TFn } from './i18n';

const REFRESH_MS = 15_000;
export type Tab = 'dashboard' | 'workspace' | 'recovery';

/** Traduce un aviso del backend; si el código no existe en el diccionario, lo muestra tal cual. */
function warningText(t: TFn, w: Warning): string {
  if (!isDictKey(w.code)) return w.code;
  const params: Record<string, string | number> = { ...(w.params ?? {}) };
  const src = params.source;
  if (typeof src === 'string' && isDictKey(src)) params.source = t(src, params);
  return t(w.code, params);
}

export default function App() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>(() => loadJSON<Tab>('tab', 'dashboard'));
  const [costView, setCostView] = useState<CostView>(() => loadJSON<CostView>('costView', 'both'));
  const [showClosed, setShowClosed] = useState(false);
  const [data, setData] = useState<Portfolio | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [sync, setSync] = useState<SyncStatus | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [windows, setWindows] = useState<ChartWindow[]>(() => loadJSON<ChartWindow[]>('windows', []));
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => saveJSON('tab', tab), [tab]);
  useEffect(() => saveJSON('costView', costView), [costView]);
  useEffect(() => saveJSON('windows', windows), [windows]);

  const load = useCallback(async () => {
    try {
      const p = await fetchPortfolio();
      setData(p);
      setError(null);
      void fetchSyncStatus().then(setSync).catch(() => {});
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    void fetchSyncStatus().then(setSync).catch(() => {});
    timer.current = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, REFRESH_MS);
    return () => window.clearInterval(timer.current);
  }, [load]);

  const onSync = async () => {
    setSyncing(true);
    try {
      await triggerSync();
      setSync(await fetchSyncStatus());
      await load();
    } catch (e) {
      setError(e);
    } finally {
      setSyncing(false);
    }
  };

  const addChart = useCallback((w: Omit<ChartWindow, 'id'>) => {
    setWindows((prev) => {
      if (prev.some((p) => p.tvSymbol === w.tvSymbol)) return prev;
      return [...prev, { ...w, id: `${w.tvSymbol}-${Date.now()}` }];
    });
  }, []);

  const openChart = useCallback(
    (w: Omit<ChartWindow, 'id'>) => {
      addChart(w);
      setTab('workspace');
    },
    [addChart],
  );

  return (
    <div className="flex h-full flex-col">
      <Header
        tab={tab}
        onTab={setTab}
        updatedAt={data?.updatedAt ?? null}
        onRefresh={load}
        onSync={onSync}
        syncing={syncing || !!sync?.running}
        sync={sync}
        chartCount={windows.length}
      />

      {tab === 'dashboard' ? (
        <main className="mx-auto w-full max-w-[1600px] flex-1 space-y-5 overflow-auto px-4 py-5 sm:px-6">
          {error != null && (
            <div className="rounded-lg border border-down/40 bg-down/10 px-4 py-3 text-sm text-down">
              {error instanceof ApiError && error.warning ? warningText(t, error.warning) : error instanceof Error ? error.message : String(error)}
            </div>
          )}
          {data?.warnings.map((w, i) => (
            <div key={i} className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-300">
              {warningText(t, w)}
            </div>
          ))}

          {loading && !data ? (
            <div className="py-24 text-center text-muted">{t('loading')}</div>
          ) : data ? (
            <>
              <SummaryCards s={data.summary} costView={costView} />
              <SpotTable
                rows={data.spot}
                costView={costView}
                onCostView={setCostView}
                showClosed={showClosed}
                onShowClosed={setShowClosed}
                onChart={openChart}
                onAddChart={addChart}
              />
              <OrdersTable rows={data.orders ?? []} history={data.orderHistory ?? []} onChart={openChart} />
              <SwingTable rows={data.spot} />
              <FuturesTable rows={data.futures} onChart={openChart} onAddChart={addChart} />
              <EarnTable rows={data.earn} />
            </>
          ) : null}
        </main>
      ) : tab === 'recovery' ? (
        <RecoveryView />
      ) : (
        <Workspace windows={windows} setWindows={setWindows} holdings={data} onAdd={addChart} />
      )}
    </div>
  );
}
