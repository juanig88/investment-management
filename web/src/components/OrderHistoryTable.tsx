import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, CandlestickChart, ExternalLink } from 'lucide-react';
import type { ChartWindow, ClosedOrder, ClosedStatus } from '../types';
import { bitgetFuturesUrl, bitgetSpotUrl, date, pct, price, qty } from '../format';
import { Th, Td, IconBtn, CoinBadge } from './ui';
import { useI18n } from '../i18n';

const PAGE = 20;

const STATUS_CLASS: Record<ClosedStatus, string> = {
  filled: 'bg-up/15 text-up',
  partial: 'bg-amber-500/15 text-amber-300',
  cancelled: 'bg-panel-2 text-muted',
  other: 'bg-panel-2 text-muted',
};

/** Órdenes cerradas (ejecutadas o canceladas), la última primero. Sirve para recuperar los datos de una orden cancelada. */
export default function OrderHistoryTable({
  rows,
  chartFor,
  onChart,
}: {
  rows: ClosedOrder[];
  chartFor: (r: ClosedOrder) => Omit<ChartWindow, 'id'>;
  onChart: (w: Omit<ChartWindow, 'id'>) => void;
}) {
  const { t } = useI18n();
  const [limit, setLimit] = useState(PAGE);

  if (!rows.length) return <div className="px-4 py-6 text-center text-sm text-muted">{t('ohEmpty')}</div>;

  return (
    <>
      <table className="w-full min-w-[1100px] text-sm">
        <thead>
          <tr>
            <Th>{t('ordColOrder')}</Th>
            <Th>{t('ohColStatus')}</Th>
            <Th right>{t('ohColOrderPrice')}</Th>
            <Th right>{t('ohColExecPrice')}</Th>
            <Th right>{t('ordColQty')}</Th>
            <Th right>{t('ordColCurrent')}</Th>
            <Th right>
              <span title={t('ohColDistanceTitle')} className="cursor-help border-b border-dotted border-muted/60">
                {t('ohColDistance')}
              </span>
            </Th>
            <Th right>{t('ordColCreated')}</Th>
            <Th right>{t('ohColClosed')}</Th>
            <Th right />
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, limit).map((r) => (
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
              <Td>
                <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${STATUS_CLASS[r.status]}`} title={r.cancelReason ?? undefined}>
                  {r.status === 'other' ? r.rawStatus : t(`ohStatus_${r.status}`)}
                </span>
              </Td>
              <Td right className="num font-medium">
                {price(r.orderPrice)}
                {r.orderPrice > 0 && !r.quote.startsWith('USD') && <span className="ml-1 text-[11px] text-muted">{r.quote}</span>}
              </Td>
              <Td right className="num">{price(r.avgPrice)}</Td>
              <Td right className="num">
                {/* Las compras a mercado se piden por monto: qty puede venir en 0 */}
                <div>{qty(r.qty > 0 ? r.qty : r.filledQty)}</div>
                {r.status === 'partial' && <div className="text-[11px] text-muted">{t('ordFilled', { v: qty(r.filledQty) })}</div>}
              </Td>
              <Td right className="num">{price(r.currentPrice)}</Td>
              <Td right className="num">
                {r.distancePct == null ? (
                  '—'
                ) : (
                  <span className="inline-flex items-center justify-end gap-0.5">
                    {r.distancePct >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                    {pct(r.distancePct)}
                  </span>
                )}
              </Td>
              <Td right className="num text-xs text-muted">{date(r.createdTime, true)}</Td>
              <Td right className="num text-xs">{date(r.closedTime, true)}</Td>
              <Td right>
                <div className="flex items-center justify-end gap-1">
                  <IconBtn title={t('actChart')} onClick={() => onChart(chartFor(r))}>
                    <CandlestickChart size={15} />
                  </IconBtn>
                  <IconBtn
                    title={t('actBitget')}
                    href={r.market === 'futures' ? bitgetFuturesUrl(r.category, r.symbol) : bitgetSpotUrl(r.symbol)}
                  >
                    <ExternalLink size={15} />
                  </IconBtn>
                </div>
              </Td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > limit && (
        <button
          onClick={() => setLimit((n) => n + PAGE)}
          className="w-full border-t border-line/60 py-2.5 text-xs text-muted hover:text-brand"
        >
          {t('ohMore', { n: rows.length - limit })}
        </button>
      )}
    </>
  );
}
