import { useMemo, useRef, useState } from 'react';
import type { RecoveryPoint } from '../types';
import { date, usd } from '../format';
import { useI18n } from '../i18n';

/**
 * Evolución: aportes netos, cartera y recuperado con ganancias, con la meta como línea de referencia.
 * Paleta validada (dataviz validate_palette, modo oscuro sobre #15171c): todos los checks pasan.
 */
const SERIES = [
  { key: 'equityUsd', color: '#3987e5', label: 'rcSeriesEquity' },
  { key: 'contributionsUsd', color: '#d95926', label: 'rcSeriesContrib' },
  { key: 'recoveredUsd', color: '#199e70', label: 'rcSeriesRecovered' },
] as const;

const W = 900;
const H = 300;
const M = { top: 16, right: 120, bottom: 28, left: 64 };

const parseDay = (d: string) => {
  const [y, m, dd] = d.split('-').map(Number);
  return new Date(y, m - 1, dd).getTime();
};

function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  // Hasta el primer tick que cubre el máximo, para que la meta y todos los datos queden dentro del eje
  for (let v = 0; out.length === 0 || out[out.length - 1] < max; v += step) out.push(v);
  return out;
}

export default function RecoveryChart({ points, goal }: { points: RecoveryPoint[]; goal: number }) {
  const { t } = useI18n();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const geo = useMemo(() => {
    const iw = W - M.left - M.right;
    const ih = H - M.top - M.bottom;
    const xs = points.map((p) => parseDay(p.day));
    const x0 = xs[0] ?? 0;
    const x1 = xs[xs.length - 1] ?? 1;
    const span = Math.max(x1 - x0, 1);
    let max = goal;
    for (const p of points) max = Math.max(max, p.contributionsUsd, p.recoveredUsd, p.equityUsd ?? 0);
    const ticks = niceTicks(max * 1.05);
    const yMax = ticks[ticks.length - 1] || 1;
    const x = (i: number) => M.left + ((xs[i] - x0) / span) * iw;
    const y = (v: number) => M.top + ih - (v / yMax) * ih;
    return { iw, ih, x, y, ticks };
  }, [points, goal]);

  if (points.length === 0) return null;
  const { x, y, ticks, ih } = geo;

  const path = (key: (typeof SERIES)[number]['key']) => {
    let d = '';
    points.forEach((p, i) => {
      const v = p[key];
      if (v == null) return;
      d += `${d ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    });
    return d;
  };

  // Etiquetas directas al final de cada serie (separadas para que no se pisen)
  const last = points[points.length - 1];
  const ends = SERIES.map((s) => {
    const idx = [...points.keys()].reverse().find((i) => points[i][s.key] != null);
    return idx == null ? null : { ...s, idx, v: points[idx][s.key] as number, ly: y(points[idx][s.key] as number) };
  })
    .filter((e): e is NonNullable<typeof e> => e != null)
    .sort((a, b) => a.ly - b.ly);
  for (let i = 1; i < ends.length; i++) if (ends[i].ly - ends[i - 1].ly < 14) ends[i].ly = ends[i - 1].ly + 14;

  const onMove = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    setHover(best);
  };

  const hp = hover != null ? points[hover] : null;
  const xTickIdx = [0, Math.floor((points.length - 1) / 2), points.length - 1].filter((v, i, a) => a.indexOf(v) === i);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-4 text-xs text-muted">
        {SERIES.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 rounded" style={{ background: s.color }} />
            {t(s.label)}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-4 border-t border-dashed border-muted" />
          {t('rcGoalLine')}
        </span>
        <button onClick={() => setShowTable((v) => !v)} className="ml-auto text-muted underline-offset-2 hover:text-brand hover:underline">
          {showTable ? t('rcHideTable') : t('rcShowTable')}
        </button>
      </div>

      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-none select-none"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          role="img"
          aria-label={t('rcChartTitle')}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke="#2a2e37" strokeWidth={1} />
              <text x={M.left - 8} y={y(v) + 4} textAnchor="end" className="fill-muted text-[11px]">
                {usd(v).replace(/[.,]00$/, '')}
              </text>
            </g>
          ))}
          {xTickIdx.map((i) => (
            <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} className="fill-muted text-[11px]">
              {date(parseDay(points[i].day))}
            </text>
          ))}

          {goal > 0 && (
            <g>
              <line x1={M.left} x2={W - M.right} y1={y(goal)} y2={y(goal)} stroke="#8a919e" strokeWidth={1.5} strokeDasharray="5 4" />
              <text x={W - M.right + 6} y={y(goal) + 4} className="fill-muted text-[11px]">
                {t('rcGoalShort')} {usd(goal)}
              </text>
            </g>
          )}

          {SERIES.map((s) => (
            <path key={s.key} d={path(s.key)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {/* Cartera: un punto por foto diaria (puede haber pocos al principio) */}
          {points.map((p, i) =>
            p.equityUsd == null ? null : <circle key={p.day} cx={x(i)} cy={y(p.equityUsd)} r={4} fill="#3987e5" stroke="#15171c" strokeWidth={2} />,
          )}

          {ends.map((e) => (
            <text key={e.key} x={W - M.right + 6} y={e.ly + 4} className="fill-text text-[11px]">
              {usd(e.v)}
            </text>
          ))}

          {hp && hover != null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + ih} stroke="#8a919e" strokeWidth={1} />
              {SERIES.map((s) =>
                hp[s.key] == null ? null : (
                  <circle key={s.key} cx={x(hover)} cy={y(hp[s.key] as number)} r={4} fill={s.color} stroke="#15171c" strokeWidth={2} />
                ),
              )}
            </g>
          )}
        </svg>

        {hp && hover != null && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-44 rounded-md border border-line bg-panel-2 px-3 py-2 text-xs shadow-lg shadow-black/40"
            style={{ left: `${(x(hover) / W) * 100}%`, transform: x(hover) > W / 2 ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)' }}
          >
            <div className="mb-1 text-muted">{date(parseDay(hp.day))}</div>
            {SERIES.map((s) => (
              <div key={s.key} className="flex items-center gap-2">
                <span className="inline-block h-0.5 w-3 rounded" style={{ background: s.color }} />
                <b className="num">{hp[s.key] == null ? '—' : usd(hp[s.key] as number)}</b>
                <span className="text-muted">{t(s.label)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {last.equityUsd != null && points.filter((p) => p.equityUsd != null).length < 3 && (
        <p className="mt-1 text-[11px] text-muted">{t('rcEquityNote')}</p>
      )}

      {showTable && (
        <div className="mt-3 max-h-64 overflow-auto rounded-md border border-line">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-panel">
              <tr className="text-muted">
                <th className="px-3 py-2 text-left font-normal">{t('rcColDay')}</th>
                {SERIES.map((s) => (
                  <th key={s.key} className="px-3 py-2 text-right font-normal">
                    {t(s.label)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map((p) => (
                <tr key={p.day} className="border-t border-line/60">
                  <td className="px-3 py-1.5">{date(parseDay(p.day))}</td>
                  {SERIES.map((s) => (
                    <td key={s.key} className="num px-3 py-1.5 text-right">
                      {p[s.key] == null ? '—' : usd(p[s.key] as number)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
