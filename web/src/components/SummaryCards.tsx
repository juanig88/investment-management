import type { CostView, Portfolio } from '../types';
import { tone, usd } from '../format';
import { useI18n } from '../i18n';

export default function SummaryCards({ s, costView }: { s: Portfolio['summary']; costView: CostView }) {
  const { t } = useI18n();
  const unreal = costView === 'fifo' ? s.spotUnrealisedFifoUsd : s.spotUnrealisedAvgUsd;
  const real = costView === 'fifo' ? s.spotRealisedFifoUsd : s.spotRealisedAvgUsd;
  const m = costView === 'fifo' ? t('methodFifo') : t('methodAvg');

  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      <Card title={t('totalEquity')} value={usd(s.totalUsd)} hint={t('totalEquityHint')} big />
      <Card title={t('spotCrypto')} value={usd(s.spotValueUsd)} hint={t('stablesHint', { v: usd(s.stablesUsd) })} />
      <Card
        title={t('unrealSpot', { m })}
        value={usd(unreal, true)}
        valueClass={tone(unreal)}
        hint={costView === 'both' ? t('fifoHint', { v: usd(s.spotUnrealisedFifoUsd, true) }) : undefined}
      />
      <Card
        title={t('realSpot', { m })}
        value={usd(real, true)}
        valueClass={tone(real)}
        hint={costView === 'both' ? t('fifoHint', { v: usd(s.spotRealisedFifoUsd, true) }) : t('realHint')}
      />
      <Card
        title={t('futuresEarn')}
        value={usd(s.futuresUnrealisedUsd, true)}
        valueClass={tone(s.futuresUnrealisedUsd)}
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
}: {
  title: string;
  value: string;
  hint?: string;
  valueClass?: string;
  big?: boolean;
}) {
  return (
    <div className={`rounded-xl border border-line bg-panel p-4 ${big ? 'col-span-2 lg:col-span-1' : ''}`}>
      <div className="text-xs text-muted">{title}</div>
      <div className={`num mt-1.5 font-semibold ${big ? 'text-2xl' : 'text-xl'} ${valueClass}`}>{value}</div>
      {hint && <div className="num mt-1 text-[11px] text-muted">{hint}</div>}
    </div>
  );
}
