import { useMemo, useState } from 'react';
import GridLayout, { WidthProvider, type Layout } from 'react-grid-layout';
import { ExternalLink, GripVertical, LayoutGrid, Plus, X, Trash2 } from 'lucide-react';
import type { ChartWindow, Portfolio } from '../types';
import { bitgetFuturesUrl, bitgetSpotUrl, tvForSpot, tvFutures, tvSpot } from '../format';
import { loadJSON, saveJSON } from '../storage';
import { useI18n, type DictKey } from '../i18n';
import TradingViewChart from './TradingViewChart';

const Grid = WidthProvider(GridLayout);
const COLS = 12;
const ROW_H = 40;

const KIND_KEY: Record<ChartWindow['kind'], DictKey> = { spot: 'kindSpot', underlying: 'kindUnderlying', perp: 'kindPerp' };

interface Props {
  windows: ChartWindow[];
  setWindows: React.Dispatch<React.SetStateAction<ChartWindow[]>>;
  holdings: Portfolio | null;
  onAdd: (w: Omit<ChartWindow, 'id'>) => void;
}

function autoLayout(ids: string[]): Layout[] {
  const n = ids.length;
  const perRow = n <= 1 ? 1 : n <= 4 ? 2 : 3;
  const w = COLS / perRow;
  const h = n <= 2 ? 16 : 10;
  return ids.map((id, i) => ({ i: id, x: (i % perRow) * w, y: Math.floor(i / perRow) * h, w, h, minW: 3, minH: 6 }));
}

export default function Workspace({ windows, setWindows, holdings, onAdd }: Props) {
  const { t, lang } = useI18n();
  const [saved, setSaved] = useState<Layout[]>(() => loadJSON<Layout[]>('layout', []));
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState('');
  const [market, setMarket] = useState<'spot' | 'perp'>('spot');

  const windowLabel = (w: ChartWindow) => (w.kind ? `${w.title} · ${t(KIND_KEY[w.kind])}` : (w.label ?? w.tvSymbol));

  // Completa el layout guardado con las ventanas nuevas (abajo de todo)
  const layout = useMemo<Layout[]>(() => {
    const byId = new Map(saved.map((l) => [l.i, l]));
    let maxY = saved.reduce((m, l) => Math.max(m, l.y + l.h), 0);
    return windows.map((w, idx) => {
      const existing = byId.get(w.id);
      if (existing) return { ...existing, minW: 3, minH: 6 };
      const l = { i: w.id, x: (idx % 2) * 6, y: maxY, w: 6, h: 12, minW: 3, minH: 6 };
      if (idx % 2 === 1) maxY += 12;
      return l;
    });
  }, [windows, saved]);

  const persist = (l: Layout[]) => {
    setSaved(l);
    saveJSON('layout', l);
  };

  const remove = (id: string) => setWindows((prev) => prev.filter((w) => w.id !== id));

  const addFromInput = () => {
    const sym = input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!sym) return;
    const full = /USDT$|USDC$|BTC$|ETH$/.test(sym) ? sym : `${sym}USDT`;
    onAdd(
      market === 'spot'
        ? { tvSymbol: tvSpot(full), title: full, kind: 'spot', bitgetUrl: bitgetSpotUrl(full) }
        : { tvSymbol: tvFutures(full), title: full, kind: 'perp', bitgetUrl: bitgetFuturesUrl('USDT-FUTURES', full) },
    );
    setInput('');
  };

  const openSymbols = new Set(windows.map((w) => w.tvSymbol));
  const suggestions: (Omit<ChartWindow, 'id'> & { short: string })[] = [
    ...(holdings?.spot ?? [])
      .filter((s) => !s.closed)
      .map((s) => {
        const tv = tvForSpot(s.coin, s.symbol);
        return { tvSymbol: tv.tvSymbol, title: s.coin, kind: tv.kind, bitgetUrl: bitgetSpotUrl(s.symbol), short: s.coin };
      }),
    ...(holdings?.futures ?? []).map((f) => ({
      tvSymbol: tvFutures(f.symbol),
      title: f.symbol,
      kind: 'perp' as const,
      bitgetUrl: bitgetFuturesUrl(f.category, f.symbol),
      short: `${f.symbol}.P`,
    })),
  ].filter((s) => !openSymbols.has(s.tvSymbol));

  return (
    <div className={`flex min-h-0 flex-1 flex-col ${busy ? 'rgl-busy select-none' : ''}`}>
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-panel px-4 py-2.5">
        <form
          className="flex items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            addFromInput();
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('wsPlaceholder')}
            className="w-36 rounded-md border border-line bg-bg px-2.5 py-1.5 text-xs outline-none focus:border-brand"
          />
          <select
            value={market}
            onChange={(e) => setMarket(e.target.value as 'spot' | 'perp')}
            className="rounded-md border border-line bg-bg px-2 py-1.5 text-xs outline-none focus:border-brand"
          >
            <option value="spot">{t('wsSpot')}</option>
            <option value="perp">{t('wsPerp')}</option>
          </select>
          <button className="flex items-center gap-1 rounded-md bg-brand px-2.5 py-1.5 text-xs font-semibold text-black hover:bg-brand-dim">
            <Plus size={13} /> {t('wsAdd')}
          </button>
        </form>

        {suggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-muted">{t('wsMyAssets')}</span>
            {suggestions.slice(0, 14).map(({ short, ...s }) => (
              <button
                key={s.tvSymbol}
                onClick={() => onAdd(s)}
                className="rounded-full border border-line px-2.5 py-0.5 text-[11px] text-muted hover:border-brand hover:text-brand"
              >
                + {short}
              </button>
            ))}
          </div>
        )}

        <div className="ml-auto flex items-center gap-1.5">
          <button
            onClick={() => persist(autoLayout(windows.map((w) => w.id)))}
            className="flex items-center gap-1 rounded-md border border-line px-2.5 py-1.5 text-xs text-muted hover:border-brand hover:text-brand"
            title={t('wsArrangeTitle')}
          >
            <LayoutGrid size={13} /> {t('wsArrange')}
          </button>
          {windows.length > 0 && (
            <button
              onClick={() => {
                setWindows([]);
                persist([]);
              }}
              className="flex items-center gap-1 rounded-md border border-line px-2.5 py-1.5 text-xs text-muted hover:border-down hover:text-down"
              title={t('wsCloseAllTitle')}
            >
              <Trash2 size={13} /> {t('wsCloseAll')}
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-2">
        {windows.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-muted">
            <LayoutGrid size={32} className="text-line" />
            <p>{t('wsEmpty')}</p>
            <p className="text-xs">{t('wsEmptyHint')}</p>
          </div>
        ) : (
          <Grid
            className="layout"
            layout={layout}
            cols={COLS}
            rowHeight={ROW_H}
            margin={[8, 8]}
            draggableHandle=".drag-handle"
            onLayoutChange={persist}
            onDragStart={() => setBusy(true)}
            onDragStop={() => setBusy(false)}
            onResizeStart={() => setBusy(true)}
            onResizeStop={() => setBusy(false)}
          >
            {windows.map((w) => (
              <div key={w.id} className="flex flex-col overflow-hidden rounded-lg border border-line bg-panel">
                <div className="drag-handle flex h-8 shrink-0 cursor-move items-center gap-2 border-b border-line px-2 text-xs">
                  <GripVertical size={13} className="text-muted" />
                  <span className="font-medium">{windowLabel(w)}</span>
                  <span className="text-muted">{w.tvSymbol}</span>
                  <div className="ml-auto flex items-center gap-1" onMouseDown={(e) => e.stopPropagation()}>
                    <a
                      href={w.bitgetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 rounded px-1.5 py-0.5 text-muted hover:bg-panel-2 hover:text-brand"
                      title={t('wsOpenBitget')}
                    >
                      <ExternalLink size={12} /> Bitget
                    </a>
                    <button
                      onClick={() => remove(w.id)}
                      className="rounded p-1 text-muted hover:bg-panel-2 hover:text-down"
                      title={t('wsCloseWindow')}
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>
                <div className="min-h-0 flex-1">
                  <TradingViewChart symbol={w.tvSymbol} locale={lang === 'pt' ? 'br' : lang} errorText={t('tvError')} />
                </div>
              </div>
            ))}
          </Grid>
        )}
      </div>
    </div>
  );
}
