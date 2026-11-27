import type { ReactNode } from 'react';

export function Section({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-panel">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {subtitle && <span className="text-xs text-muted">{subtitle}</span>}
        <div className="ml-auto flex flex-wrap items-center gap-3">{actions}</div>
      </div>
      <div className="overflow-x-auto">{children}</div>
    </section>
  );
}

export function Th({
  children,
  right,
  small,
  className = '',
}: {
  children?: ReactNode;
  right?: boolean;
  small?: boolean;
  className?: string;
}) {
  return (
    <th
      className={`whitespace-nowrap font-normal text-muted ${small ? 'px-3 py-2 text-[11px]' : 'px-3 py-2.5 text-xs'} ${
        right ? 'text-right' : 'text-left'
      } ${className}`}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  right,
  small,
  className = '',
}: {
  children?: ReactNode;
  right?: boolean;
  small?: boolean;
  className?: string;
}) {
  return (
    <td className={`whitespace-nowrap ${small ? 'px-3 py-2' : 'px-3 py-3'} ${right ? 'text-right' : 'text-left'} ${className}`}>
      {children}
    </td>
  );
}

export function IconBtn({
  title,
  onClick,
  href,
  children,
}: {
  title: string;
  onClick?: () => void;
  href?: string;
  children: ReactNode;
}) {
  const cls =
    'inline-flex h-7 w-7 items-center justify-center rounded-md border border-line text-muted transition hover:border-brand hover:text-brand';
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" title={title} className={cls}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" title={title} onClick={onClick} className={cls}>
      {children}
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="flex rounded-md border border-line bg-bg p-0.5 text-xs">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`rounded px-2.5 py-1 transition ${
            value === o.value ? 'bg-panel-2 text-brand' : 'text-muted hover:text-text'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const BADGE_COLORS = ['#f7931a', '#627eea', '#14f195', '#f3ba2f', '#e84142', '#00e5ff', '#8247e5', '#26a17b', '#ff007a', '#2a5ada'];

export function CoinBadge({ coin }: { coin: string }) {
  let h = 0;
  for (const c of coin) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const color = BADGE_COLORS[h % BADGE_COLORS.length];
  return (
    <div
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
      style={{ background: `${color}22`, color }}
    >
      {coin.slice(0, 3)}
    </div>
  );
}
