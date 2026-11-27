import { Fragment, useState } from 'react';
import { ChevronRight, ExternalLink, CandlestickChart, Plus } from 'lucide-react';
import type { ChartWindow, FuturesHolding } from '../types';
import { bitgetFuturesUrl, date, pct, price, qty, tone, tvFutures, usd } from '../format';
import { Section, Th, Td, IconBtn } from './ui';
import { useI18n } from '../i18n';

interface Props {
  rows: FuturesHolding[];
  onChart: (w: Omit<ChartWindow, 'id'>) => void;
  onAddChart: (w: Omit<ChartWindow, 'id'>) => void;
}

const CAT_LABEL: Record<string, string> = {
  'USDT-FUTURES': 'USDT-M',
  'USDC-FUTURES': 'USDC-M',
  'COIN-FUTURES': 'Coin-M',
};

export default function FuturesTable({ rows, onChart, onAddChart }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState<Set<string>>(new Set());
  if (!rows.length) return null;
  const key = (r: FuturesHolding) => `${r.category}:${r.symbol}:${r.posSide}`;
  const toggle = (k: string) =>
    setOpen((prev) => {
      const n = new Set(prev);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  const chartFor = (r: FuturesHolding): Omit<ChartWindow, 'id'> => ({
    tvSymbol: tvFutures(r.symbol),
    title: `${r.symbol} ${CAT_LABEL[r.category] ?? ''}`.trim(),
    kind: 'perp',
    bitgetUrl: bitgetFuturesUrl(r.category, r.symbol),
  });

  return (
    <Section title={t('futuresTitle')} subtitle={t('openPositions', { n: rows.length })}>
      <table className="w-full min-w-[1000px] text-sm">
        <thead>
          <tr>
            <Th className="w-8" />
            <Th>{t('fContract')}</Th>
            <Th>{t('fOpened')}</Th>
            <Th right>{t('fSize')}</Th>
            <Th right>{t('fEntry')}</Th>
            <Th right>{t('fMark')}</Th>
            <Th right>{t('fLiq')}</Th>
            <Th right>{t('fMargin')}</Th>
            <Th right>{t('fUnreal')}</Th>
            <Th right>{t('colActions')}</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const k = key(r);
            const isOpen = open.has(k);
            return (
              <Fragment key={k}>
                <tr className="cursor-pointer border-t border-line/60 hover:bg-panel-2/60" onClick={() => toggle(k)}>
                  <Td>
                    <ChevronRight size={16} className={`text-muted transition-transform ${isOpen ? 'rotate-90 text-brand' : ''}`} />
                  </Td>
                  <Td>
                    <div className="font-medium">{r.symbol}</div>
                    <div className="flex gap-1.5 text-[11px]">
                      <span className={r.posSide === 'long' ? 'text-up' : 'text-down'}>
                        {r.posSide === 'long' ? t('fLong') : t('fShort')} {r.leverage}x
                      </span>
                      <span className="text-muted">
                        {CAT_LABEL[r.category] ?? r.category} · {r.marginMode === 'crossed' ? t('fCrossed') : t('fIsolated')}
                      </span>
                    </div>
                  </Td>
                  <Td className="num text-muted">{date(r.openedAt, true)}</Td>
                  <Td right className="num">{qty(r.size)}</Td>
                  <Td right className="num">{price(r.avgPrice)}</Td>
                  <Td right className="num">{price(r.markPrice)}</Td>
                  <Td right className="num text-amber-300/90">{r.liquidationPrice > 0 ? price(r.liquidationPrice) : '—'}</Td>
                  <Td right className="num">
                    {qty(r.margin)} <span className="text-muted">{r.marginCoin}</span>
                  </Td>
                  <Td right className={`num ${tone(r.unrealisedPnl)}`}>
                    <div className="font-medium">
                      {r.marginCoin === 'USDT' || r.marginCoin === 'USDC'
                        ? usd(r.unrealisedPnl, true)
                        : `${qty(r.unrealisedPnl)} ${r.marginCoin}`}
                    </div>
                    <div className="text-[11px]">{pct(r.pnlPct)}</div>
                  </Td>
                  <Td right>
                    <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                      <IconBtn title={t('actChart')} onClick={() => onChart(chartFor(r))}>
                        <CandlestickChart size={15} />
                      </IconBtn>
                      <IconBtn title={t('actAdd')} onClick={() => onAddChart(chartFor(r))}>
                        <Plus size={15} />
                      </IconBtn>
                      <IconBtn title={t('wsOpenBitget')} href={bitgetFuturesUrl(r.category, r.symbol)}>
                        <ExternalLink size={15} />
                      </IconBtn>
                    </div>
                  </Td>
                </tr>
                {isOpen && (
                  <tr className="bg-bg/60">
                    <td colSpan={10} className="px-4 pb-4 pt-1">
                      <div className="overflow-hidden rounded-lg border border-line bg-panel">
                        <div className="flex flex-wrap gap-x-6 border-b border-line px-4 py-2.5 text-xs text-muted">
                          <span>
                            {t('fRealized')} <b className={`num ${tone(r.realisedPnl)}`}>{qty(r.realisedPnl)} {r.marginCoin}</b>
                          </span>
                          <span>
                            {t('fFunding')} <b className={`num ${tone(r.funding)}`}>{qty(r.funding)} {r.marginCoin}</b>
                          </span>
                        </div>
                        {r.operations.length === 0 ? (
                          <div className="p-4 text-xs text-muted">{t('fNoOps')}</div>
                        ) : (
                          <table className="w-full text-xs">
                            <thead>
                              <tr>
                                <Th small>{t('dDate')}</Th>
                                <Th small>{t('fOperation')}</Th>
                                <Th small right>{t('dQty')}</Th>
                                <Th small right>{t('dExecPrice')}</Th>
                                <Th small right>{t('dFee')}</Th>
                                <Th small right>{t('fClosePnl')}</Th>
                              </tr>
                            </thead>
                            <tbody>
                              {r.operations.map((o, i) => (
                                <tr key={`${o.orderId}-${i}`} className="border-t border-line/50">
                                  <Td small className="num text-muted">{date(o.time, true)}</Td>
                                  <Td small>
                                    <span className={o.side === 'buy' ? 'text-up' : 'text-down'}>
                                      {o.side === 'buy' ? t('buy') : t('sell')}
                                    </span>
                                    {o.tradeSide && <span className="ml-1 text-muted">({o.tradeSide === 'open' ? t('fOpen') : o.tradeSide === 'close' ? t('fClose') : o.tradeSide})</span>}
                                  </Td>
                                  <Td small right className="num">{qty(o.qty)}</Td>
                                  <Td small right className="num">{price(o.price)}</Td>
                                  <Td small right className="num text-muted">
                                    {qty(o.fee)} {o.feeCoin}
                                  </Td>
                                  <Td small right className={`num ${tone(o.pnl)}`}>{o.pnl ? qty(o.pnl) : '—'}</Td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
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
