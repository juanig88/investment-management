import { useMemo, useRef, useState } from 'react';
import type { RecoveryPoint } from '../types';
import { date, usd } from '../format';
import { useI18n, type DictKey } from '../i18n';

/**
 * Gráfico de líneas diario de la pestaña Recuperación (sirve para los tres gráficos).
 * Un color por entidad, igual en todos los gráficos. Paleta validada con el validador de dataviz
 * (modo oscuro sobre #15171c, los 5 colores juntos): todos los checks pasan.
 */
export const RC_SERIES = {
  equityUsd: { color: '#3987e5', label: 'rcSeriesEquity' },
  contributionsUsd: { color: '#d95926', label: 'rcSeriesContrib' },
  recoveredUsd: { color: '#199e70', label: 'rcSeriesRecovered' },
  consolidatedUsd: { color: '#c98500', label: 'rcSeriesConsolidated' },
  unrealizedUsd: { color: '#9085e9', label: 'rcSeriesUnrealized' },
} satisfies Record<string, { color: string; label: DictKey }>;
export type SeriesKey = keyof typeof RC_SERIES;
type ValueKey = Exclude<keyof RecoveryPoint, 'day'> & SeriesKey;

const W = 900;
const H = 300;
const M = { top: 16, right: 120, bottom: 28, left: 64 };
const SURFACE = '#15171c';

const parseDay = (d: string) => {
  const [y, m, dd] = d.split('-').map(Number);
  return new Date(y, m - 1, dd).getTime();
};

/** Ticks "lindos" que cubren [min, max]; el 0 siempre es uno de ellos. */
function niceTicks(min: number, max: number, count = 4): number[] {
  const lo = Math.min(min, 0);
  const hi = Math.max(max, 0);
  const span = hi - lo || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.floor(lo / step) * step; out.length === 0 || out[out.length - 1] < hi; v += step) out.push(+v.toFixed(10));
  return out;
}

interface Props {
  points: RecoveryPoint[];
  series: ValueKey[];
  /** Línea punteada de referencia (la pérdida a recuperar); omitir para no dibujarla */
  goal?: number;
  /** Nota debajo del gráfico (por ejemplo, que hay pocas fotos) */
  note?: string;
}

export default function RecoveryChart({ points, series, goal, note }: Props) {
  const { t } = useI18n();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const geo = useMemo(() => {
    const ih = H - M.top - M.bottom;
    const xs = points.map((p) => parseDay(p.day));
    const x0 = xs[0] ?? 0;
    const span = Math.max((xs[xs.length - 1] ?? 1) - x0, 1);
    let min = 0;
    let max = goal ?? 0;
    for (const p of points)
      for (const k of series) {
        const v = p[k];
        if (v != null) {
          min = Math.min(min, v);
          max = Math.max(max, v);
        }
      }
    const pad = (max - min) * 0.05;
    // Abajo el eje termina justo debajo del mínimo (no en un tick entero) para que un negativo chico no desperdicie espacio
    const yMin = min < 0 ? min - pad : 0;
    const all = niceTicks(yMin, max + pad);
    const yMax = all[all.length - 1] || 1;
    const ticks = all.filter((v) => v >= yMin);
    const x = (i: number) => M.left + ((xs[i] - x0) / span) * (W - M.left - M.right);
    const y = (v: number) => M.top + ih - ((v - yMin) / (yMax - yMin || 1)) * ih;
    return { ih, x, y, ticks };
  }, [points, series, goal]);

  if (points.length === 0) return null;
  const { x, y, ticks, ih } = geo;

  const path = (key: ValueKey) => {
    let d = '';
    points.forEach((p, i) => {
      const v = p[key];
      if (v == null) return;
      d += `${d ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    });
    return d;
  };
  // Series con pocos valores (las que salen de fotos diarias) se marcan con puntos
  const sparse = (key: ValueKey) => points.filter((p) => p[key] != null).length < points.length;

  // Etiquetas directas al final de cada serie, separadas para que no se pisen
  const ends = series
    .map((key) => {
      const idx = [...points.keys()].reverse().find((i) => points[i][key] != null);
      return idx == null ? null : { key, v: points[idx][key] as number, ly: y(points[idx][key] as number) };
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
        {/* Con una sola serie el título del gráfico ya la nombra */}
        {series.length > 1 &&
          series.map((k) => (
            <span key={k} className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 rounded" style={{ background: RC_SERIES[k].color }} />
              {t(RC_SERIES[k].label)}
            </span>
          ))}
        {goal != null && goal > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-4 border-t border-dashed border-muted" />
            {t('rcGoalLine')}
          </span>
        )}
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
          aria-label={series.map((k) => t(RC_SERIES[k].label)).join(', ')}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke={v === 0 ? '#3a3f4b' : '#2a2e37'} strokeWidth={1} />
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

          {goal != null && goal > 0 && (
            <g>
              <line x1={M.left} x2={W - M.right} y1={y(goal)} y2={y(goal)} stroke="#8a919e" strokeWidth={1.5} strokeDasharray="5 4" />
              <text x={W - M.right + 6} y={y(goal) + 4} className="fill-muted text-[11px]">
                {t('rcGoalShort')} {usd(goal)}
              </text>
            </g>
          )}

          {series.map((k) => (
            <path key={k} d={path(k)} fill="none" stroke={RC_SERIES[k].color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {series.filter(sparse).map((k) =>
            points.map((p, i) =>
              p[k] == null ? null : <circle key={`${k}-${p.day}`} cx={x(i)} cy={y(p[k] as number)} r={4} fill={RC_SERIES[k].color} stroke={SURFACE} strokeWidth={2} />,
            ),
          )}

          {ends.map((e) => (
            <text key={e.key} x={W - M.right + 6} y={e.ly + 4} className="fill-text text-[11px]">
              {usd(e.v)}
            </text>
          ))}

          {hp && hover != null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + ih} stroke="#8a919e" strokeWidth={1} />
              {series.map((k) =>
                hp[k] == null ? null : <circle key={k} cx={x(hover)} cy={y(hp[k] as number)} r={4} fill={RC_SERIES[k].color} stroke={SURFACE} strokeWidth={2} />,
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
            {series.map((k) => (
              <div key={k} className="flex items-center gap-2">
                <span className="inline-block h-0.5 w-3 rounded" style={{ background: RC_SERIES[k].color }} />
                <b className="num">{hp[k] == null ? '—' : usd(hp[k] as number)}</b>
                <span className="text-muted">{t(RC_SERIES[k].label)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {note && <p className="mt-1 text-[11px] text-muted">{note}</p>}

      {showTable && (
        <div className="mt-3 max-h-64 overflow-auto rounded-md border border-line">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-panel">
              <tr className="text-muted">
                <th className="px-3 py-2 text-left font-normal">{t('rcColDay')}</th>
                {series.map((k) => (
                  <th key={k} className="px-3 py-2 text-right font-normal">
                    {t(RC_SERIES[k].label)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map((p) => (
                <tr key={p.day} className="border-t border-line/60">
                  <td className="px-3 py-1.5">{date(parseDay(p.day))}</td>
                  {series.map((k) => (
                    <td key={k} className="num px-3 py-1.5 text-right">
                      {p[k] == null ? '—' : usd(p[k] as number)}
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
