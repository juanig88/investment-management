import type { EarnHolding } from '../types';
import { qty, usd } from '../format';
import { Section, Th, Td, CoinBadge } from './ui';
import { getLocale, useI18n } from '../i18n';

export default function EarnTable({ rows }: { rows: EarnHolding[] }) {
  const { t } = useI18n();
  if (!rows.length) return null;
  return (
    <Section title={t('earnTitle')} subtitle={t('productsCount', { n: rows.length })}>
      <table className="w-full min-w-[800px] text-sm">
        <thead>
          <tr>
            <Th>{t('colAsset')}</Th>
            <Th>{t('eType')}</Th>
            <Th right>{t('eAmount')}</Th>
            <Th right>{t('eValue')}</Th>
            <Th right>{t('eApy')}</Th>
            <Th right>{t('eYesterday')}</Th>
            <Th right>{t('eTotal')}</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e, i) => (
            <tr key={`${e.coin}-${e.periodType}-${i}`} className="border-t border-line/60">
              <Td>
                <div className="flex items-center gap-2.5">
                  <CoinBadge coin={e.coin} />
                  <span className="font-medium">{e.coin}</span>
                </div>
              </Td>
              <Td className="text-muted">
                {e.periodType === 'flexible' ? t('eFlexible') : `${t('eFixed')}${e.period ? ` · ${t('eDays', { n: e.period })}` : ''}`}
                {e.holdDays ? <span className="ml-1 text-[11px]">({e.holdDays} d)</span> : null}
              </Td>
              <Td right className="num">{qty(e.amount)}</Td>
              <Td right className="num">{usd(e.valueUsd)}</Td>
              <Td right className="num text-brand">{e.apy != null ? `${e.apy.toLocaleString(getLocale(), { maximumFractionDigits: 2 })}%` : '—'}</Td>
              <Td right className="num text-up">+{qty(e.lastProfit)}</Td>
              <Td right className="num text-up">
                +{qty(e.totalProfit)}
                {e.profitUsd != null && <div className="text-[11px] text-muted">{usd(e.profitUsd)}</div>}
              </Td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}
