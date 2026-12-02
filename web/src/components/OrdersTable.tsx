import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, CandlestickChart, Check, ExternalLink } from 'lucide-react';
import type { ChartWindow, ClosedOrder, OpenOrder } from '../types';
import { bitgetFuturesUrl, bitgetSpotUrl, date, pct, price, qty, tone, tvForSpot, tvFutures, usd } from '../format';
import { Section, Th, Td, IconBtn, CoinBadge, Segmented } from './ui';
import OrderHistoryTable from './OrderHistoryTable';
import { useI18n } from '../i18n';
import { loadJSON, saveJSON } from '../storage';

type Filter = 'all' | 'buy' | 'sell';
type View = 'open' | 'history';
type StatusFilter = 'all' | 'cancelled' | 'filled';

interface Props {
  rows: OpenOrder[];
  history: ClosedOrder[];
  onChart: (w: Omit<ChartWindow, 'id'>) => void;
}

/**
 * Órdenes abiertas: precio objetivo, precio actual y cuánto falta.
 * "Falta" = cuánto tiene que moverse el precio actual para tocar el objetivo.
 */
export default function OrdersTable({ rows, history, onChart }: Props) {
  const { t } = useI18n();
  const [filter, setFilterState] = useState<Filter>(() => loadJSON<Filter>('ordersFilter', 'all'));
  const setFilter = (f: Filter) => {
    setFilterState(f);
    saveJSON('ordersFilter', f);
  };
  const [view, setView] = useState<View>('open');
  const [status, setStatus] = useState<StatusFilter>('all');
  const list = rows.filter((r) => filter === 'all' || r.side === filter);
  // "Canceladas" incluye las que se cancelaron después de ejecutarse en parte
  const closed = history.filter(
    (r) =>
      (filter === 'all' || r.side === filter) &&
      (status === 'all' || (status === 'filled' ? r.status === 'filled' : r.status === 'cancelled' || r.status === 'partial')),
  );

  const chartFor = (r: OpenOrder | ClosedOrder): Omit<ChartWindow, 'id'> => {
    if (r.market === 'futures') {
      return { tvSymbol: tvFutures(r.symbol), title: r.symbol, kind: 'perp', bitgetUrl: bitgetFuturesUrl(r.category, r.symbol) };
    }
    const tv = tvForSpot(r.coin, r.symbol);
    return { tvSymbol: tv.tvSymbol, title: r.coin, kind: tv.kind, bitgetUrl: bitgetSpotUrl(r.symbol) };
  };

  return (
    <Section
      title={t('ordPanelTitle')}
      subtitle={view === 'history' ? t('ohSubtitle') : t('ordSubtitle')}
      actions={
        <>
          {view === 'history' && (
            <Segmented<StatusFilter>
              value={status}
              onChange={setStatus}
              options={[
                { value: 'all', label: t('ordFilterAll') },
                { value: 'cancelled', label: t('ohFilterCancelled') },
                { value: 'filled', label: t('ohFilterFilled') },
              ]}
            />
          )}
          <Segmented<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: t('ordFilterAll') },
              { value: 'buy', label: t('ordFilterBuy') },
              { value: 'sell', label: t('ordFilterSell') },
            ]}
          />
          <Segmented<View>
            value={view}
            onChange={setView}
            options={[
              { value: 'open', label: `${t('ohViewOpen')} (${rows.length})` },
              { value: 'history', label: t('ohViewHistory') },
            ]}
          />
        </>
      }
    >
      {view === 'history' ? (
        <OrderHistoryTable rows={closed} chartFor={chartFor} onChart={onChart} />
      ) : list.length === 0 ? (
        <div className="px-4 py-6 text-center text-sm text-muted">{t('ordEmpty')}</div>
      ) : (
        <table className="w-full min-w-[1200px] text-sm">
          <thead>
            <tr>
              <Th>{t('ordColOrder')}</Th>
              <Th right>{t('ordColTarget')}</Th>
              <Th right>{t('ordColCurrent')}</Th>
              <Th right>
                <span title={t('ordColDistanceTitle')} className="cursor-help border-b border-dotted border-muted/60">
                  {t('ordColDistance')}
                </span>
              </Th>
              <Th>
                <span title={t('ordColProgressTitle')} className="cursor-help border-b border-dotted border-muted/60">
                  {t('ordColProgress')}
                </span>
              </Th>
              <Th right>{t('ordColRef')}</Th>
              <Th right>{t('ordColVsRef')}</Th>
              <Th right>{t('ordColPnlTarget')}</Th>
              <Th right>{t('ordColQty')}</Th>
              <Th right>{t('ordColValue')}</Th>
              <Th right>{t('ordColCreated')}</Th>
              <Th right />
            </tr>
          </thead>
          <tbody>
            {list.map((r) => {
              const reached = r.distancePct != null && (r.side === 'sell' ? r.distancePct <= 0 : r.distancePct >= 0) && r.kind === 'limit';
              const bitgetUrl = r.market === 'futures' ? bitgetFuturesUrl(r.category, r.symbol) : bitgetSpotUrl(r.symbol);
              return (
                <tr key={r.id} className="border-t border-line/60 hover:bg-panel-2/60">
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <CoinBadge coin={r.coin} />
                      <div>
                        <div className="flex items-center gap-1.5 font-medium">
                          {r.coin}
                          <span className={`rounded px-1.5 text-[10px] font-semibold ${r.side === 'buy' ? 'bg-up/15 text-up' : 'bg-down/15 text-down'}`}>
                            {r.side === 'buy' ? t('ordBuy') : t('ordSell')}
                          </span>
                        </div>
                        <div className="text-[11px] text-muted">
                          {t(`ordKind_${r.kind}`)} · {r.symbol}
                          {r.market === 'futures' && ` · ${r.category}`}
                        </div>
                      </div>
                    </div>
                  </Td>
                  <Td right className="num font-medium">
                    {price(r.targetPrice)}
                    {!r.quote.startsWith('USD') && <span className="ml-1 text-[11px] text-muted">{r.quote}</span>}
                  </Td>
                  <Td right className="num">{price(r.currentPrice)}</Td>
                  <Td right className="num">
                    {reached ? (
                      <span className="inline-flex items-center gap-1 text-up">
                        <Check size={13} /> {t('ordReached')}
                      </span>
                    ) : r.distancePct == null ? (
                      '—'
                    ) : (
                      <div>
                        <span className="inline-flex items-center justify-end gap-0.5 font-medium text-text">
                          {r.distancePct >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                          {pct(r.distancePct)}
                        </span>
                        <div className="text-[11px] text-muted">{r.distancePct >= 0 ? t('ordNeedsUp') : t('ordNeedsDown')}</div>
                      </div>
                    )}
                  </Td>
                  <Td>
                    <Progress v={r.progressPct} />
                  </Td>
                  <Td right className="num">
                    {r.refType ? (
                      <>
                        <div>{price(r.refUsd)}</div>
                        <div className="text-[11px] text-muted">{t(`ordRef_${r.refType}`)}</div>
                      </>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </Td>
                  {/* Venta: más arriba del costo = ganancia (verde). Compra: más abajo de la venta/costo = recomprás barato (verde). */}
                  <Td right className={`num font-medium ${tone(r.targetVsRefPct == null ? null : r.side === 'sell' ? r.targetVsRefPct : -r.targetVsRefPct)}`}>
                    {pct(r.targetVsRefPct)}
                  </Td>
                  <Td right className={`num ${tone(r.pnlAtTargetUsd)}`}>{usd(r.pnlAtTargetUsd, true)}</Td>
                  <Td right className="num">
                    <div>{qty(r.qty)}</div>
                    {r.filledQty > 0 && <div className="text-[11px] text-muted">{t('ordFilled', { v: qty(r.filledQty) })}</div>}
                    {r.coversPct != null && <div className="text-[11px] text-muted">{t('ordCovers', { v: pct(r.coversPct).replace('+', '') })}</div>}
                  </Td>
                  <Td right className="num">{usd(r.valueUsd)}</Td>
                  <Td right className="num text-xs text-muted">{date(r.createdTime, true)}</Td>
                  <Td right>
                    <div className="flex items-center justify-end gap-1">
                      <IconBtn title={t('actChart')} onClick={() => onChart(chartFor(r))}>
                        <CandlestickChart size={15} />
                      </IconBtn>
                      <IconBtn title={t('actBitget')} href={bitgetUrl}>
                        <ExternalLink size={15} />
                      </IconBtn>
                    </div>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Section>
  );
}

/** Barra de avance: de la referencia (0 %) al objetivo (100 %). Negativo = se alejó de la referencia en sentido contrario. */
function Progress({ v }: { v: number | null }) {
  if (v == null) return <span className="text-muted">—</span>;
  const clamped = Math.max(0, Math.min(1, v));
  const color = v >= 1 ? 'bg-up' : v < 0 ? 'bg-down' : 'bg-brand';
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-line">
        <div className={`h-full ${color}`} style={{ width: `${(v < 0 ? 0.04 : clamped) * 100}%` }} />
      </div>
      <span className={`num w-14 text-xs ${v < 0 ? 'text-down' : 'text-muted'}`}>{(v * 100).toFixed(0)}%</span>
    </div>
  );
}
