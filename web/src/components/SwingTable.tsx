import { ArrowDownRight, ArrowUpRight, ExternalLink } from 'lucide-react';
import type { LastOp, SpotHolding } from '../types';
import { bitgetSpotUrl, date, isReality, pct, price, tone, usd } from '../format';
import { Section, Th, Td, IconBtn, CoinBadge } from './ui';
import { useI18n } from '../i18n';

/**
 * Seguimiento de compra/venta: cuánto se movió el precio desde tu última compra y tu última venta.
 * Después de vender, que el precio BAJE es bueno (vendiste caro y podés recomprar más barato).
 */
export default function SwingTable({ rows }: { rows: SpotHolding[] }) {
  const { t } = useI18n();
  const list = rows
    .filter((r) => r.lastBuyOp || r.lastSellOp)
    .sort((a, b) => lastTime(b) - lastTime(a));
  if (!list.length) return null;

  return (
    <Section
      title={t('swingTitle')}
      subtitle={t('swingSubtitle')}
    >
      <table className="w-full min-w-[1000px] text-sm">
        <thead>
          <tr>
            <Th>{t('colAsset')}</Th>
            <Th right>{t('colPrice')}</Th>
            <Th right>{t('colLastBuyOp')}</Th>
            <Th right>{t('sinceBuy')}</Th>
            <Th right>{t('colLastSellOp')}</Th>
            <Th right>{t('sinceSell')}</Th>
            <Th>{t('reading')}</Th>
            <Th right>{t('realized')}</Th>
            <Th right />
          </tr>
        </thead>
        <tbody>
          {list.map((r) => {
            const lastIsSell = !!r.lastSellOp && (!r.lastBuyOp || r.lastSellOp.time > r.lastBuyOp.time);
            return (
              <tr key={r.coin} className="border-t border-line/60 hover:bg-panel-2/60">
                <Td>
                  <div className="flex items-center gap-2.5">
                    <CoinBadge coin={r.coin} />
                    <div>
                      <div className="flex items-center gap-1.5 font-medium">
                        {r.coin}
                        {isReality(r.coin) && <span className="rounded bg-brand/10 px-1 text-[10px] font-normal text-brand" title={t('stockBadgeTitle')}>{t('stockBadge')}</span>}
                      </div>
                      <div className="text-[11px] text-muted">{r.closed ? t('noPosition') : t('inPortfolio')}</div>
                    </div>
                  </div>
                </Td>
                <Td right className="num">{price(r.price)}</Td>
                <OpCell op={r.lastBuyOp} highlight={!lastIsSell} />
                <Td right className={`num font-medium ${tone(r.lastBuyOp?.changeSincePct)}`}>
                  <Change v={r.lastBuyOp?.changeSincePct} />
                </Td>
                <OpCell op={r.lastSellOp} highlight={lastIsSell} />
                {/* Después de vender, bajar es favorable → verde; subir → rojo */}
                <Td right className={`num font-medium ${tone(r.lastSellOp?.changeSincePct != null ? -r.lastSellOp.changeSincePct : null)}`}>
                  <Change v={r.lastSellOp?.changeSincePct} />
                </Td>
                <Td>
                  <Reading r={r} lastIsSell={lastIsSell} />
                </Td>
                <Td right className={`num ${tone(r.fifo.realizedUsd)}`}>
                  <div>{usd(r.fifo.realizedUsd, true)}</div>
                  {r.fifo.realizedPct != null && <div className="text-[11px]">{pct(r.fifo.realizedPct)}</div>}
                </Td>
                <Td right>
                  <IconBtn title={t('actBitget')} href={bitgetSpotUrl(r.symbol)}>
                    <ExternalLink size={15} />
                  </IconBtn>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Section>
  );
}

function lastTime(r: SpotHolding): number {
  return Math.max(r.lastBuyOp?.time ?? 0, r.lastSellOp?.time ?? 0);
}

function OpCell({ op, highlight }: { op: LastOp | null; highlight: boolean }) {
  if (!op) return <Td right className="text-muted">—</Td>;
  return (
    <Td right className="num">
      <div className={highlight ? 'font-medium text-text' : 'text-text/80'}>{price(op.priceUsd)}</div>
      <div className="text-[11px] text-muted">{date(op.time, true)}</div>
    </Td>
  );
}

function Change({ v }: { v: number | null | undefined }) {
  if (v == null) return <>—</>;
  const Icon = v >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center justify-end gap-0.5">
      <Icon size={13} />
      {pct(v)}
    </span>
  );
}

function Reading({ r, lastIsSell }: { r: SpotHolding; lastIsSell: boolean }) {
  const { t } = useI18n();
  if (lastIsSell && r.lastSellOp?.changeSincePct != null) {
    const c = r.lastSellOp.changeSincePct;
    return c < 0 ? (
      <Badge className="bg-up/15 text-up">{t('fellSinceSell', { v: pct(Math.abs(c)).replace('+', '') })}</Badge>
    ) : (
      <Badge className="bg-down/15 text-down">{t('roseSinceSell', { v: pct(c) })}</Badge>
    );
  }
  if (r.lastBuyOp?.changeSincePct != null) {
    const c = r.lastBuyOp.changeSincePct;
    return c >= 0 ? (
      <Badge className="bg-up/15 text-up">{t('upSinceBuy', { v: pct(c) })}</Badge>
    ) : (
      <Badge className="bg-down/15 text-down">{t('downSinceBuy', { v: pct(c) })}</Badge>
    );
  }
  return <span className="text-muted">—</span>;
}

function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={`num whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium ${className}`}>{children}</span>;
}
