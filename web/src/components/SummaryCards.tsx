import type { CostView, Portfolio } from '../types';
import { pct, tone, usd } from '../format';
import { useI18n } from '../i18n';

export default function SummaryCards({ s, costView }: { s: Portfolio['summary']; costView: CostView }) {
  const { t } = useI18n();
  const unreal = costView === 'fifo' ? s.spotUnrealisedFifoUsd : s.spotUnrealisedAvgUsd;
  const real = costView === 'fifo' ? s.spotRealisedFifoUsd : s.spotRealisedAvgUsd;
  const unrealPct = costView === 'fifo' ? s.spotUnrealisedFifoPct : s.spotUnrealisedAvgPct;
  const realPct = costView === 'fifo' ? s.spotRealisedFifoPct : s.spotRealisedAvgPct;
  const both = (v: number, p: number | null) => `${usd(v, true)}${p != null ? ` (${pct(p)})` : ''}`;
  const m = costView === 'fifo' ? t('methodFifo') : t('methodAvg');
  const openBase = costView === 'fifo' ? s.spotOpenCostFifoUsd : s.spotOpenCostAvgUsd;
  const soldBase = costView === 'fifo' ? s.spotSoldCostFifoUsd : s.spotSoldCostAvgUsd;

  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      <Card title={t('totalEquity')} value={usd(s.totalUsd)} hint={t('totalEquityHint')} big />
      <Card title={t('spotCrypto')} value={usd(s.spotValueUsd)} hint={t('stablesHint', { v: usd(s.stablesUsd) })} />
      <Card
        title={t('unrealSpot', { m })}
        value={usd(unreal, true)}
        valueClass={tone(unreal)}
        pct={unrealPct}
        base={unrealPct != null ? t('baseOpen', { v: usd(openBase) }) : undefined}
        hint={costView === 'both' ? t('fifoHint', { v: both(s.spotUnrealisedFifoUsd, s.spotUnrealisedFifoPct) }) : undefined}
      />
      <Card
        title={t('realSpot', { m })}
        value={usd(real, true)}
        valueClass={tone(real)}
        pct={realPct}
        base={realPct != null ? t('baseSold', { v: usd(soldBase) }) : undefined}
        hint={costView === 'both' ? t('fifoHint', { v: both(s.spotRealisedFifoUsd, s.spotRealisedFifoPct) }) : t('realHint')}
      />
      <Card
        title={t('futuresEarn')}
        value={usd(s.futuresUnrealisedUsd, true)}
        valueClass={tone(s.futuresUnrealisedUsd)}
        pct={s.futuresUnrealisedPct}
        base={s.futuresUnrealisedPct != null ? t('baseMargin', { v: usd(s.futuresMarginUsd) }) : undefined}
        hint={t('earnHint', { v: usd(s.earnValueUsd), p: usd(s.earnProfitUsd) })}
      />
    </section>
  );
}

function Card({
  title,
  value,
  hint,
  valueClass = '',
  big = false,
  pct: p = null,
  base,
}: {
  base?: string;
  title: string;
  value: string;
  pct?: number | null;
  hint?: string;
  valueClass?: string;
  big?: boolean;
}) {
  return (
    <div className={`rounded-xl border border-line bg-panel p-4 ${big ? 'col-span-2 lg:col-span-1' : ''}`}>
      <div className="text-xs text-muted">{title}</div>
      <div className={`num mt-1.5 flex items-baseline gap-2 font-semibold ${valueClass}`}>
        <span className={big ? 'text-2xl' : 'text-xl'}>{value}</span>
        {p != null && <span className="text-sm font-medium">{pct(p)}</span>}
      </div>
      {base && <div className="num mt-1 text-[11px] text-text/70">{base}</div>}
      {hint && <div className="num mt-1 text-[11px] text-muted">{hint}</div>}
    </div>
  );
}
