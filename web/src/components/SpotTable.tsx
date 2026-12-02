import { Fragment, useState } from 'react';
import { ChevronRight, ExternalLink, CandlestickChart, Plus, Info } from 'lucide-react';
import type { ChartWindow, CostView, Operation, SpotHolding } from '../types';
import { bitgetSpotUrl, date, isReality, pct, price, qty, tone, tvForSpot, usd } from '../format';
import { useI18n, type DictKey } from '../i18n';
import { Section, Th, Td, IconBtn, Segmented, CoinBadge } from './ui';

interface Props {
  rows: SpotHolding[];
  costView: CostView;
  onCostView: (v: CostView) => void;
  showClosed: boolean;
  onShowClosed: (v: boolean) => void;
  onChart: (w: Omit<ChartWindow, 'id'>) => void;
  onAddChart: (w: Omit<ChartWindow, 'id'>) => void;
}

const SOURCE_KEY: Record<string, DictKey> = { spot: 'srcSpot', funding: 'srcFunding', ipo: 'srcIpo' };

export default function SpotTable({ rows, costView, onCostView, showClosed, onShowClosed, onChart, onAddChart }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState<Set<string>>(new Set());
  const visible = rows.filter((r) => showClosed || !r.closed);
  const toggle = (coin: string) =>
    setOpen((prev) => {
      const n = new Set(prev);
      if (n.has(coin)) n.delete(coin);
      else n.add(coin);
      return n;
    });

  const showAvg = costView !== 'fifo';
  const showFifo = costView !== 'avg';
  const colCount = 8 + (showAvg ? 2 : 0) + (showFifo ? 2 : 0);

  const chartFor = (r: SpotHolding): Omit<ChartWindow, 'id'> => {
    const tv = tvForSpot(r.coin, r.symbol);
    return { tvSymbol: tv.tvSymbol, title: r.coin, kind: tv.kind, bitgetUrl: bitgetSpotUrl(r.symbol) };
  };

  return (
    <Section
      title={t('spotTitle')}
      subtitle={t('assetsCount', { n: visible.length })}
      actions={
        <>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted">
            <input
              type="checkbox"
              checked={showClosed}
              onChange={(e) => onShowClosed(e.target.checked)}
              className="accent-[var(--color-brand)]"
            />
            {t('showClosed')}
          </label>
          <Segmented
            value={costView}
            onChange={onCostView}
            options={[
              { value: 'avg', label: t('methodAvg') },
              { value: 'fifo', label: t('methodFifo') },
              { value: 'both', label: t('methodBoth') },
            ]}
          />
        </>
      }
    >
      <table className="w-full min-w-[1000px] text-sm">
        <thead>
          <tr>
            <Th className="w-8" />
            <Th>{t('colAsset')}</Th>
            <Th>{t('colFirstBuy')}</Th>
            <Th>{t('colLastBuy')}</Th>
            <Th right>{t('colQty')}</Th>
            <Th right>{t('colPrice')}</Th>
            <Th right>{t('colValue')}</Th>
            {showAvg && <Th right>{t('colAvgPrice')}</Th>}
            {showAvg && <Th right>{t('colPnlAvg')}</Th>}
            {showFifo && <Th right>{t('colFifoPrice')}</Th>}
            {showFifo && <Th right>{t('colPnlFifo')}</Th>}
            <Th right>{t('colActions')}</Th>
          </tr>
        </thead>
        <tbody>
          {visible.length === 0 && (
            <tr>
              <td colSpan={colCount} className="py-10 text-center text-muted">
                {t('noSpot')}
              </td>
            </tr>
          )}
          {visible.map((r) => {
            const isOpen = open.has(r.coin);
            return (
              <Fragment key={r.coin}>
                <tr
                  className={`cursor-pointer border-t border-line/60 hover:bg-panel-2/60 ${r.closed ? 'opacity-60' : ''}`}
                  onClick={() => toggle(r.coin)}
                >
                  <Td>
                    <ChevronRight size={16} className={`text-muted transition-transform ${isOpen ? 'rotate-90 text-brand' : ''}`} />
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <CoinBadge coin={r.coin} />
                      <div>
                        <div className="flex items-center gap-1.5 font-medium">
                          {r.coin}
                          {isReality(r.coin) && (
                            <span className="rounded bg-brand/10 px-1 text-[10px] font-normal text-brand" title={t('stockBadgeTitle')}>
                              {t('stockBadge')}
                            </span>
                          )}
                        </div>
                        <div className={`num text-[11px] ${tone(r.change24h)}`}>{t('change24h', { v: pct(r.change24h) })}</div>
                      </div>
                    </div>
                  </Td>
                  <Td className="num text-muted">{date(r.firstBuy, true)}</Td>
                  <Td className="num text-muted">{date(r.lastBuy, true)}</Td>
                  <Td right className="num">
                    <div>{qty(r.accountQty)}</div>
                    <QtyNote r={r} />
                  </Td>
                  <Td right className="num">{price(r.price)}</Td>
                  <Td right className="num font-medium">{usd(r.valueUsd)}</Td>
                  {showAvg && <Td right className="num">{price(r.avg.price)}</Td>}
                  {showAvg && <PnlCell pnl={r.avg.pnlUsd} pctV={r.avg.pnlPct} />}
                  {showFifo && <Td right className="num">{price(r.fifo.price)}</Td>}
                  {showFifo && <PnlCell pnl={r.fifo.pnlUsd} pctV={r.fifo.pnlPct} />}
                  <Td right>
                    <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                      <IconBtn title={t('actChart')} onClick={() => onChart(chartFor(r))}>
                        <CandlestickChart size={15} />
                      </IconBtn>
                      <IconBtn title={t('actAdd')} onClick={() => onAddChart(chartFor(r))}>
                        <Plus size={15} />
                      </IconBtn>
                      <IconBtn title={t('actBitget')} href={bitgetSpotUrl(r.symbol)}>
                        <ExternalLink size={15} />
                      </IconBtn>
                    </div>
                  </Td>
                </tr>
                {isOpen && (
                  <tr className="bg-bg/60">
                    <td colSpan={colCount} className="px-4 pb-4 pt-1">
                      <Detail r={r} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </Section>
  );
}

function PnlCell({ pnl, pctV }: { pnl: number | null; pctV: number | null }) {
  return (
    <Td right className={`num ${tone(pnl)}`}>
      <div className="font-medium">{usd(pnl, true)}</div>
      <div className="text-[11px]">{pct(pctV)}</div>
    </Td>
  );
}

/**
 * Venta vs. compra anterior: positivo = vendiste más caro de lo que compraste (bien).
 * Compra vs. venta anterior: negativo = recompraste más barato de lo que vendiste (bien).
 */
function VsPrevCell({ o }: { o: Operation }) {
  const { t } = useI18n();
  if (o.vsPrevPct == null || o.vsPrevPrice == null) {
    return (
      <Td small right className="text-muted">
        —
      </Td>
    );
  }
  const good = o.side === 'sell' ? o.vsPrevPct : -o.vsPrevPct;
  return (
    <Td small right className={`num ${tone(good)}`}>
      <span title={t(o.side === 'sell' ? 'prevBuyAt' : 'prevSellAt', { p: price(o.vsPrevPrice) })}>
        {pct(o.vsPrevPct)} <span className="text-[10px] text-muted">{t(o.side === 'sell' ? 'vsBuy' : 'vsSell')}</span>
      </span>
    </Td>
  );
}

function QtyNote({ r }: { r: SpotHolding }) {
  const { t } = useI18n();
  const notes: string[] = [];
  const { trading, funding, earn } = r.accountBreakdown;
  if (funding > 0) notes.push(t('qtyFunding', { q: qty(funding) }));
  if (earn > 0) notes.push(t('qtyEarn', { q: qty(earn) }));
  if (trading > 0 && notes.length) notes.unshift(t('qtyTrading', { q: qty(trading) }));
  const untracked = r.untrackedQty > 1e-9 && r.accountQty > 0 && r.untrackedQty / r.accountQty > 0.001;
  const diff = Math.abs(r.accountQty - r.trackedQty) > 1e-9 && r.trackedQty > r.accountQty;
  if (!notes.length && !untracked && !diff) return null;
  const title = [
    ...notes,
    untracked ? t('untrackedTitle', { q: qty(r.untrackedQty), t: qty(r.trackedQty) }) : '',
    diff ? t('histDiffTitle', { t: qty(r.trackedQty) }) : '',
  ]
    .filter(Boolean)
    .join('\n');
  return (
    <div className="flex items-center justify-end gap-1 text-[11px] text-amber-300/90" title={title}>
      <Info size={11} />
      {untracked
        ? t('untrackedShort', { q: qty(r.untrackedQty) })
        : diff
          ? t('histShort', { q: qty(r.trackedQty) })
          : notes.join(' · ')}
    </div>
  );
}

function Detail({ r }: { r: SpotHolding }) {
  const { t } = useI18n();
  if (!r.operations.length) {
    return <div className="rounded-lg border border-line bg-panel p-4 text-xs text-muted">{t('noOps', { coin: r.coin })}</div>;
  }
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-panel">
      <div className="flex flex-wrap gap-x-6 gap-y-1 border-b border-line px-4 py-2.5 text-xs text-muted">
        <span>
          {t('realizedAvg')} <b className={`num ${tone(r.avg.realizedUsd)}`}>{usd(r.avg.realizedUsd, true)}{r.avg.realizedPct != null && ` (${pct(r.avg.realizedPct)})`}</b>
        </span>
        <span>
          {t('realizedFifo')} <b className={`num ${tone(r.fifo.realizedUsd)}`}>{usd(r.fifo.realizedUsd, true)}{r.fifo.realizedPct != null && ` (${pct(r.fifo.realizedPct)})`}</b>
        </span>
        <span>
          {t('openCostAvg')} <b className="num text-text">{usd(r.avg.costUsd)}</b>
        </span>
        {r.approxUsd && <span className="text-amber-300">{t('approxNote')}</span>}
      </div>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-muted">
            <Th small>{t('dDate')}</Th>
            <Th small>{t('dType')}</Th>
            <Th small>{t('dPairSource')}</Th>
            <Th small right>{t('dQty')}</Th>
            <Th small right>{t('dExecPrice')}</Th>
            <Th small right>{t('dUnitCost')}</Th>
            <Th small right>{t('dTotal')}</Th>
            <Th small right>{t('dFee')}</Th>
            <Th small right>{t('dVsPrev')}</Th>
            <Th small right>{t('dSince')}</Th>
            <Th small right>{t('dRemaining')}</Th>
            <Th small right>{t('dProfit')}</Th>
          </tr>
        </thead>
        <tbody>
          {r.operations.map((o) => (
            <tr key={`${o.orderId}-${o.side}`} className="border-t border-line/50">
              <Td small className="num text-muted">{date(o.time, true)}</Td>
              <Td small>
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${o.side === 'buy' ? 'bg-up/15 text-up' : 'bg-down/15 text-down'}`}
                >
                  {t(o.side === 'buy' ? 'buy' : 'sell')}
                </span>
              </Td>
              <Td small className="text-muted">
                {o.symbol}
                <span className="ml-1.5 rounded border border-line px-1 text-[10px]">
                  {SOURCE_KEY[o.source] ? t(SOURCE_KEY[o.source]) : o.source}
                </span>
              </Td>
              <Td small right className="num">{qty(o.qty)}</Td>
              <Td small right className="num">
                {price(o.price)} <span className="text-muted">{o.quote}</span>
              </Td>
              <Td small right className="num">
                {price(o.priceUsd)}
                {o.approxUsd ? ' ≈' : ''}
              </Td>
              <Td small right className="num">{usd(o.valueUsd)}</Td>
              <Td small right className="num text-muted">{usd(o.feeUsd)}</Td>
              <VsPrevCell o={o} />
              {/* Tras una venta, que el precio baje es favorable */}
              <Td
                small
                right
                className={`num ${tone(o.changeSincePct == null ? null : o.side === 'sell' ? -o.changeSincePct : o.changeSincePct)}`}
              >
                {pct(o.changeSincePct)}
              </Td>
              <Td small right className="num">{o.side === 'buy' ? qty(o.remainingQty) : '—'}</Td>
              <Td small right className="num">
                {o.side === 'buy' ? (
                  (o.remainingQty ?? 0) > 1e-12 ? (
                    <span className={tone(o.pnlUsd)}>
                      {usd(o.pnlUsd, true)} <span className="text-[11px]">({pct(o.pnlPct)})</span>
                    </span>
                  ) : (
                    <span className="text-muted">{t('sold')}</span>
                  )
                ) : (
                  <span className={tone(o.realizedFifoUsd)} title={t('avgTitle', { v: usd(o.realizedAvgUsd ?? null, true) })}>
                    {usd(o.realizedFifoUsd ?? null, true)} <span className="text-[11px] text-muted">{t('realizedFifoShort')}</span>
                  </span>
                )}
              </Td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
