import { useCallback, useEffect, useRef, useState } from 'react';
import { Pencil, Target } from 'lucide-react';
import type { Recovery, RecoverySettings } from '../types';
import { fetchRecovery, saveRecoverySettings } from '../api';
import { date, pct, usd } from '../format';
import { getLocale, useI18n } from '../i18n';
import { Section } from './ui';
import RecoveryChart, { RC_SERIES } from './RecoveryChart';

const REFRESH_MS = 30_000;
const MAX_MONTHS = 600;

/**
 * Simulación mes a mes: cada mes la cartera rinde `rate` (eso cuenta como ganancia realizada) y se suma el aporte.
 * Devuelve en cuántos meses (a) las ganancias cubren lo que falta recuperar y (b) la cartera llega al monto perdido.
 */
export function project(opts: { equity: number; recovered: number; loss: number; monthly: number; rate: number }) {
  let cap = opts.equity;
  let rec = opts.recovered;
  let byGains: number | null = rec >= opts.loss ? 0 : null;
  let byEquity: number | null = cap >= opts.loss ? 0 : null;
  for (let m = 1; m <= MAX_MONTHS && (byGains == null || byEquity == null); m++) {
    const gain = cap * opts.rate;
    rec += gain;
    cap += gain + opts.monthly;
    if (byGains == null && rec >= opts.loss) byGains = m;
    if (byEquity == null && cap >= opts.loss) byEquity = m;
  }
  return { byGains, byEquity };
}

/** "diciembre de 2026" → "Diciembre de 2026" (solo la primera letra; CSS capitalize pondría "De") */
const upperFirst = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);
const monthYear = (d: Date, locale: string) => upperFirst(d.toLocaleDateString(locale, { month: 'long', year: 'numeric' }));

function monthLabel(ym: string, locale: string) {
  const [y, m] = ym.split('-').map(Number);
  return monthYear(new Date(y, m - 1, 1), locale);
}

function addMonths(n: number) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return d;
}

export default function RecoveryView() {
  const { t } = useI18n();
  const locale = getLocale();
  const [data, setData] = useState<Recovery | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await fetchRecovery());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => document.visibilityState === 'visible' && void load(), REFRESH_MS);
    return () => window.clearInterval(id);
  }, [load]);

  if (error && !data) return <div className="mx-auto max-w-5xl p-6 text-sm text-down">{error}</div>;
  if (!data) return <div className="py-24 text-center text-muted">{t('loading')}</div>;

  const showForm = editing || !data.configured;
  const s = data.settings;
  const thisMonth = data.months[0];
  const monthPct = s.monthlyGoal > 0 && thisMonth ? thisMonth.netUsd / s.monthlyGoal : null;
  const equityPct = data.lossUsd > 0 && data.equityUsd != null ? data.equityUsd / data.lossUsd : null;
  const fewSnaps = data.series.filter((p) => p.equityUsd != null).length < 3;
  const proj =
    data.configured && data.equityUsd != null
      ? project({ equity: data.equityUsd, recovered: data.recovered.totalUsd, loss: data.lossUsd, monthly: s.monthlyGoal, rate: s.projectedMonthlyRate })
      : null;

  return (
    <main className="mx-auto w-full max-w-[1600px] flex-1 space-y-5 overflow-auto px-4 py-5 sm:px-6">
      {showForm ? (
        <SettingsForm
          initial={s}
          onCancel={data.configured ? () => setEditing(false) : undefined}
          onSaved={async () => {
            setEditing(false);
            await load();
          }}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-panel px-4 py-3 text-xs text-muted">
          <Target size={15} className="text-brand" />
          <span>
            {t('rcLossLine', {
              dep: usd(s.lostDeposited),
              wd: usd(s.lostWithdrawn),
              rem: usd(s.lostRemaining),
            })}{' '}
            = <b className="num text-text">{usd(data.lossUsd)}</b>
          </span>
          <button onClick={() => setEditing(true)} className="ml-auto inline-flex items-center gap-1 hover:text-brand">
            <Pencil size={12} /> {t('rcEdit')}
          </button>
        </div>
      )}

      {data.configured && (
        <>
          <section className="grid gap-3 lg:grid-cols-3">
            {/* 1) Recuperado: total (realizado + no realizado), con el desglose en la barra */}
            <div className="rounded-xl border border-line bg-panel p-5 lg:col-span-2">
              <div className="text-xs text-muted">{t('rcTotalTitle')}</div>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className={`num text-3xl font-semibold ${data.consolidatedUsd < 0 ? 'text-down' : 'text-up'}`}>{usd(data.consolidatedUsd)}</span>
                <span className="num text-sm text-muted">
                  {t('rcOf', { v: usd(data.lossUsd) })} · <b className="text-text">{pct(data.consolidatedPct).replace('+', '')}</b>
                </span>
              </div>
              <SplitBar loss={data.lossUsd} realized={data.recovered.totalUsd} unrealized={data.unrealizedUsd} />
              <div className="num mt-3 text-sm">
                {t('rcRemaining')} <b>{usd(data.remainingConsolidatedUsd)}</b>
                <span className="ml-2 text-xs text-muted">{t('rcRemainingRealizedOnly', { v: usd(data.remainingUsd) })}</span>
              </div>
              {data.lossUsd > 0 && data.consolidatedUsd >= data.lossUsd && (
                <div className="mt-2 rounded-md bg-up/10 px-3 py-1.5 text-xs font-medium text-up">{t('rcConsolidatedReached')}</div>
              )}
              <div className="num mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
                <span>
                  {t('rcSrcSpot')} <b className="text-text">{usd(data.recovered.spotUsd, true)}</b>
                </span>
                <span>
                  {t('rcSrcFutures')} <b className="text-text">{usd(data.recovered.futuresUsd, true)}</b>
                </span>
                <span>
                  {t('rcSrcEarn')} <b className="text-text">{usd(data.recovered.earnUsd, true)}</b>
                </span>
              </div>
              <p className="mt-2 text-[11px] text-muted">{t('rcTotalHint')}</p>
            </div>

            {/* 2) Informativo: la cartera contando la plata que vas ingresando */}
            <div className="rounded-xl border border-line bg-panel p-5">
              <div className="text-xs text-muted">{t('rcEquityTitle')}</div>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3">
                <span className="num text-2xl font-semibold">{usd(data.equityUsd)}</span>
                <span className="num text-sm text-muted">
                  {t('rcOf', { v: usd(data.lossUsd) })} · <b className="text-text">{pct(equityPct).replace('+', '')}</b>
                </span>
              </div>
              <Bar value={equityPct} color="bg-brand" />
              <div className="num mt-3 space-y-1 text-xs text-muted">
                <div className="flex justify-between">
                  <span>{t('rcContribNet')}</span>
                  <b className="text-text">{usd(data.contributions.netUsd)}</b>
                </div>
                <div className="flex justify-between pl-3">
                  <span>{t('rcDeposits')}</span>
                  <span>{usd(data.contributions.depositsUsd)}</span>
                </div>
                <div className="flex justify-between pl-3">
                  <span>{t('rcWithdrawals')}</span>
                  <span>−{usd(data.contributions.withdrawalsUsd)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('rcTotalGain')}</span>
                  <b className={data.totalGainUsd != null && data.totalGainUsd < 0 ? 'text-down' : 'text-up'}>{usd(data.totalGainUsd, true)}</b>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-muted">
                {t('rcEquityHint')}
                {data.contributions.since && ` ${t('rcSince', { d: date(data.contributions.since) })}`}
              </p>
            </div>
          </section>

          <section className="grid gap-3 lg:grid-cols-2">
            <Section title={t('rcMonthsTitle')} subtitle={t('rcMonthsSubtitle', { v: usd(s.monthlyGoal) })}>
              <div className="p-4">
                <div className="text-xs text-muted">{t('rcThisMonth')}</div>
                <div className="num mt-1 text-xl font-semibold">
                  {usd(thisMonth?.netUsd ?? 0)} <span className="text-sm font-normal text-muted">/ {usd(s.monthlyGoal)}</span>
                </div>
                <Bar value={monthPct} color={monthPct != null && monthPct >= 1 ? 'bg-up' : 'bg-brand'} />
                <div className="mt-1 text-xs text-muted">
                  {monthPct != null && monthPct >= 1
                    ? t('rcMonthDone')
                    : t('rcMonthLeft', { v: usd(Math.max(s.monthlyGoal - (thisMonth?.netUsd ?? 0), 0)) })}
                </div>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-muted">
                    <th className="px-4 py-2 text-left font-normal">{t('rcColMonth')}</th>
                    <th className="px-4 py-2 text-right font-normal">{t('rcDeposits')}</th>
                    <th className="px-4 py-2 text-right font-normal">{t('rcWithdrawals')}</th>
                    <th className="px-4 py-2 text-right font-normal">{t('rcColNet')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.months.map((m) => (
                    <tr key={m.month} className="border-t border-line/60">
                      <td className="whitespace-nowrap px-4 py-2">{monthLabel(m.month, locale)}</td>
                      <td className="num px-4 py-2 text-right">{usd(m.depositsUsd)}</td>
                      <td className="num px-4 py-2 text-right text-muted">{m.withdrawalsUsd ? `−${usd(m.withdrawalsUsd)}` : '—'}</td>
                      <td className="num px-4 py-2 text-right">
                        {usd(m.netUsd)} {s.monthlyGoal > 0 && m.netUsd >= s.monthlyGoal && <span className="text-up">✓</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Section>

            <div>
              <Section title={t('rcProjTitle')} subtitle={t('rcProjSubtitle')}>
                <div className="space-y-4 p-4">
                  <RateInput
                    value={s.projectedMonthlyRate}
                    onSave={async (rate) => {
                      await saveRecoverySettings({ projectedMonthlyRate: rate });
                      await load();
                    }}
                  />
                  {proj && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ProjCard
                        title={t('rcProjGains')}
                        months={proj.byGains}
                        never={s.projectedMonthlyRate === 0 ? t('rcProjNeverZero') : t('rcProjTooLong')}
                      />
                      <ProjCard title={t('rcProjEquity')} months={proj.byEquity} never={t('rcProjTooLong')} />
                    </div>
                  )}
                  <p className="text-[11px] text-muted">{t('rcProjDisclaimer', { v: usd(s.monthlyGoal) })}</p>
                </div>
              </Section>
            </div>
          </section>

          <Section title={t('rcChartTitle')} subtitle={t('rcChartSubtitle')}>
            <div className="p-4">
              <RecoveryChart
                points={data.series}
                series={['equityUsd', 'contributionsUsd', 'recoveredUsd']}
                goal={data.lossUsd}
                note={fewSnaps ? t('rcEquityNote') : undefined}
              />
            </div>
          </Section>

          <section className="grid gap-3 xl:grid-cols-2">
            <Section title={t('rcChartUnrealTitle')} subtitle={t('rcChartUnrealSubtitle')}>
              <div className="p-4">
                <RecoveryChart points={data.series} series={['unrealizedUsd']} note={fewSnaps ? t('rcSnapNote') : undefined} />
              </div>
            </Section>
            <Section title={t('rcChartConsTitle')} subtitle={t('rcChartConsSubtitle')}>
              <div className="p-4">
                <RecoveryChart points={data.series} series={['consolidatedUsd', 'recoveredUsd']} note={fewSnaps ? t('rcSnapNote') : undefined} />
              </div>
            </Section>
          </section>

          {data.contributions.unpricedCoins.length > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-300">
              {t('rcUnpriced', { coins: data.contributions.unpricedCoins.join(', ') })}
            </div>
          )}
        </>
      )}
    </main>
  );
}

/** 30 → "2 años y 6 meses", 12 → "1 año", 1 → "1 mes" (con singulares) */
function duration(t: ReturnType<typeof useI18n>['t'], months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  const parts: string[] = [];
  if (y) parts.push(t(y === 1 ? 'rcYear' : 'rcYears', { n: y }));
  if (m) parts.push(t(m === 1 ? 'rcMonth' : 'rcMonths', { n: m }));
  return parts.join(t('rcAnd'));
}

/**
 * Barra de la pérdida a recuperar en dos tramos: realizado (asegurado) y no realizado (si vendieras hoy).
 * Cada tramo tiene un ancho mínimo para que se vea aunque sea chico, y al pasar el mouse (o con foco) muestra su monto.
 * Colores validados con el validador de dataviz sobre el fondo de la barra (#262a33).
 */
const BAR_REALIZED = '#199e70';
const BAR_UNREALIZED = '#c98500';
// Ancho mínimo de cada tramo en px: con montos chicos frente a la pérdida, igual se ven y se pueden señalar
const MIN_SEG_PX = 14;

function SplitBar({ loss, realized, unrealized }: { loss: number; realized: number; unrealized: number }) {
  const { t } = useI18n();
  const [hover, setHover] = useState<'realized' | 'unrealized' | null>(null);
  // Centro (px) del tramo señalado, medido en pantalla para ubicar el tooltip encima
  const [tipX, setTipX] = useState(0);
  const segRefs = useRef<Partial<Record<'realized' | 'unrealized', HTMLDivElement | null>>>({});
  const point = (key: 'realized' | 'unrealized', el: HTMLElement) => {
    setHover(key);
    setTipX(el.offsetLeft + el.offsetWidth / 2);
  };
  const share = (v: number) => (loss > 0 ? Math.max(0, Math.min(1, v / loss)) * 100 : 0);
  const rW = realized > 0 ? share(realized) : 0;
  const uW = unrealized > 0 ? Math.min(share(unrealized), 100 - rW) : 0;

  const segs = [
    { key: 'realized' as const, width: rW, show: realized > 0, color: BAR_REALIZED, label: t('rcBarRealized'), value: realized },
    { key: 'unrealized' as const, width: uW, show: unrealized > 0, color: BAR_UNREALIZED, label: t('rcBarUnrealized'), value: unrealized },
  ];
  const tip = segs.find((s) => s.key === hover);

  const detail = (v: number) => `${usd(v, true)}${loss > 0 ? ` · ${pct(v / loss).replace('+', '')} ${t('rcOfLoss')}` : ''}`;

  return (
    <div className="mt-3">
      <div className="relative">
        <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-full bg-line">
          {segs.map((s) =>
            s.show ? (
              <div
                key={s.key}
                ref={(el) => {
                  segRefs.current[s.key] = el;
                }}
                tabIndex={0}
                aria-label={`${s.label}: ${detail(s.value)}`}
                onPointerEnter={(e) => point(s.key, e.currentTarget)}
                onPointerLeave={() => setHover(null)}
                onFocus={(e) => point(s.key, e.currentTarget)}
                onBlur={() => setHover(null)}
                className={`h-full cursor-help outline-none transition-opacity first:rounded-l-full last:rounded-r-full ${
                  hover && hover !== s.key ? 'opacity-50' : ''
                }`}
                style={{ width: `${s.width}%`, minWidth: MIN_SEG_PX, flexShrink: 0, background: s.color }}
              />
            ) : null,
          )}
        </div>
        {tip && (
          <div
            className="pointer-events-none absolute top-full z-10 mt-2 whitespace-nowrap rounded-md border border-line bg-panel-2 px-3 py-2 text-xs shadow-lg shadow-black/40"
            // Cerca del borde izquierdo el tooltip arranca en el tramo en vez de centrarse, para no salirse de la tarjeta
            style={{ left: tipX, transform: tipX < 110 ? 'translateX(-12px)' : 'translateX(-50%)' }}
          >
            <div className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: tip.color }} />
              <span className="text-muted">{tip.label}</span>
            </div>
            <div className="num mt-0.5 font-semibold">{detail(tip.value)}</div>
          </div>
        )}
      </div>
      {/* Leyenda con montos: también resalta el tramo al pasar el mouse */}
      <div className="num mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs">
        {segs.map((s) => (
          <span
            key={s.key}
            onPointerEnter={() => {
              const el = segRefs.current[s.key];
              if (el) point(s.key, el);
            }}
            onPointerLeave={() => setHover(null)}
            className="inline-flex cursor-default items-center gap-1.5 text-muted"
          >
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
            {s.label}
            <b className={s.value < 0 ? 'text-down' : 'text-text'}>{usd(s.value, true)}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

function Bar({ value, color }: { value: number | null; color: string }) {
  const w = Math.max(0, Math.min(1, value ?? 0)) * 100;
  return (
    <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${w}%` }} />
    </div>
  );
}

function ProjCard({ title, months, never }: { title: string; months: number | null; never: string }) {
  const { t } = useI18n();
  const locale = getLocale();
  return (
    <div className="rounded-lg border border-line bg-bg/40 p-3">
      <div className="text-xs text-muted">{title}</div>
      {months == null ? (
        <div className="mt-1 text-sm text-muted">{never}</div>
      ) : months === 0 ? (
        <div className="mt-1 text-lg font-semibold text-up">{t('rcProjReached')}</div>
      ) : (
        <>
          <div className="mt-1 text-lg font-semibold">{duration(t, months)}</div>
          <div className="text-xs text-muted">≈ {monthYear(addMonths(months), locale)}</div>
        </>
      )}
    </div>
  );
}

function RateInput({ value, onSave }: { value: number; onSave: (rate: number) => Promise<void> }) {
  const { t } = useI18n();
  const [text, setText] = useState(String(+(value * 100).toFixed(2)));
  useEffect(() => setText(String(+(value * 100).toFixed(2))), [value]);
  const commit = () => {
    const n = Number(text.replace(',', '.'));
    if (Number.isFinite(n) && n >= 0 && n <= 100 && Math.abs(n / 100 - value) > 1e-9) void onSave(n / 100);
  };
  return (
    <label className="flex flex-wrap items-center gap-2 text-xs text-muted">
      {t('rcProjRate')}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
        inputMode="decimal"
        className="num w-16 rounded-md border border-line bg-bg px-2 py-1 text-right text-text outline-none focus:border-brand"
      />
      %
    </label>
  );
}

function SettingsForm({ initial, onSaved, onCancel }: { initial: RecoverySettings; onSaved: () => Promise<void>; onCancel?: () => void }) {
  const { t } = useI18n();
  const [form, setForm] = useState({
    lostDeposited: String(initial.lostDeposited || ''),
    lostWithdrawn: String(initial.lostWithdrawn || ''),
    lostRemaining: String(initial.lostRemaining || ''),
    monthlyGoal: String(initial.monthlyGoal),
  });
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const n = (v: string) => (v.trim() === '' ? 0 : Number(v.replace(',', '.')));
  const loss = n(form.lostDeposited) - n(form.lostWithdrawn) - n(form.lostRemaining);

  const fields: { key: keyof typeof form; label: string }[] = [
    { key: 'lostDeposited', label: t('rcFormDeposited') },
    { key: 'lostWithdrawn', label: t('rcFormWithdrawn') },
    { key: 'lostRemaining', label: t('rcFormRemaining') },
    { key: 'monthlyGoal', label: t('rcFormMonthly') },
  ];

  return (
    <Section title={t('rcFormTitle')} subtitle={t('rcFormSubtitle')}>
      <form
        className="space-y-4 p-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const body = Object.fromEntries(fields.map((f) => [f.key, n(form[f.key])]));
          if (Object.values(body).some((v) => !Number.isFinite(v) || v < 0)) return setErr(t('rcFormInvalid'));
          setSaving(true);
          try {
            await saveRecoverySettings(body);
            await onSaved();
          } catch (e2) {
            setErr(e2 instanceof Error ? e2.message : String(e2));
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {fields.map((f) => (
            <label key={f.key} className="text-xs text-muted">
              {f.label}
              <input
                value={form[f.key]}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                inputMode="decimal"
                placeholder="0"
                className="num mt-1 w-full rounded-md border border-line bg-bg px-2.5 py-1.5 text-sm text-text outline-none focus:border-brand"
              />
            </label>
          ))}
        </div>
        <div className="num text-sm">
          {t('rcFormLoss')} <b className={loss > 0 ? 'text-down' : 'text-muted'}>{Number.isFinite(loss) ? usd(Math.max(loss, 0)) : '—'}</b>
        </div>
        <p className="text-[11px] text-muted">{t('rcFormPrivacy')}</p>
        {err && <div className="text-xs text-down">{err}</div>}
        <div className="flex gap-2">
          <button disabled={saving} className="rounded-md bg-brand px-3 py-1.5 text-xs font-semibold text-black hover:bg-brand-dim disabled:opacity-60">
            {t('rcFormSave')}
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel} className="rounded-md border border-line px-3 py-1.5 text-xs text-muted hover:text-text">
              {t('rcFormCancel')}
            </button>
          )}
        </div>
      </form>
    </Section>
  );
}
