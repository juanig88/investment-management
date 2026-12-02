import { useEffect, useRef, useState } from 'react';
import { LayoutDashboard, LayoutGrid, TrendingUp, RefreshCw, DatabaseZap, Globe, Check, ChevronDown } from 'lucide-react';
import type { Tab } from '../App';
import type { SyncStatus } from '../types';
import { date } from '../format';
import { LANGS, useI18n } from '../i18n';

interface Props {
  tab: Tab;
  onTab: (t: Tab) => void;
  updatedAt: number | null;
  onRefresh: () => void;
  onSync: () => void;
  syncing: boolean;
  sync: SyncStatus | null;
  chartCount: number;
}

export default function Header({ tab, onTab, updatedAt, onRefresh, onSync, syncing, sync, chartCount }: Props) {
  const { t } = useI18n();
  const syncErrors = sync?.lastResult ? Object.entries(sync.lastResult.perCategory).filter(([, v]) => v.error) : [];

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-6 px-4 sm:px-6">
        <div className="flex items-center gap-2">
          <img src="/favicon.svg" alt="" className="h-7 w-7" />
          <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight">
            {t('brandMy')} <span className="text-brand">{t('brandPortfolio')}</span>
          </span>
        </div>

        <nav className="flex items-center gap-1 text-sm">
          <TabBtn active={tab === 'dashboard'} onClick={() => onTab('dashboard')}>
            <LayoutDashboard size={15} /> {t('tabDashboard')}
          </TabBtn>
          <TabBtn active={tab === 'workspace'} onClick={() => onTab('workspace')}>
            <LayoutGrid size={15} /> {t('tabWorkspace')}
            {chartCount > 0 && <span className="rounded bg-brand/15 px-1.5 text-[11px] text-brand">{chartCount}</span>}
          </TabBtn>
          <TabBtn active={tab === 'recovery'} onClick={() => onTab('recovery')}>
            <TrendingUp size={15} /> {t('tabRecovery')}
          </TabBtn>
        </nav>

        <div className="ml-auto flex items-center gap-3 text-xs text-muted">
          {updatedAt && <span className="hidden whitespace-nowrap lg:inline">{t('updatedAt', { time: date(updatedAt, true) })}</span>}
          {sync && (
            <span
              className={`hidden whitespace-nowrap xl:inline ${syncErrors.length ? 'text-amber-400' : ''}`}
              title={
                syncErrors.length
                  ? syncErrors.map(([k, v]) => `${k}: ${v.error}`).join('\n')
                  : sync.lastResult
                    ? t('lastSync', { time: date(sync.lastResult.finishedAt, true) })
                    : ''
              }
            >
              {t('storedExecs', { n: sync.totalStored })}
              {syncErrors.length ? ' ⚠' : ''}
            </span>
          )}
          <LanguageMenu />
          <button
            onClick={onRefresh}
            className="rounded-md border border-line p-2 text-text hover:border-brand hover:text-brand"
            title={t('refreshTitle')}
          >
            <RefreshCw size={14} />
          </button>
          <button
            onClick={onSync}
            disabled={syncing}
            className="flex items-center gap-1.5 rounded-md bg-brand px-3 py-1.5 text-xs font-semibold text-black hover:bg-brand-dim disabled:opacity-60"
            title={t('syncTitle')}
          >
            <DatabaseZap size={14} className={syncing ? 'animate-pulse' : ''} />
            {syncing ? t('syncing') : t('sync')}
          </button>
        </div>
      </div>
    </header>
  );
}

function LanguageMenu() {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = LANGS.find((l) => l.code === lang) ?? LANGS[0];

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-md border border-line px-2 py-1.5 text-text hover:border-brand hover:text-brand"
        title={t('language')}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Globe size={14} />
        <span className="font-medium">{current.short}</span>
        <ChevronDown size={12} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-1.5 w-40 overflow-hidden rounded-lg border border-line bg-panel py-1 shadow-xl shadow-black/40">
          {LANGS.map((l) => (
            <button
              key={l.code}
              role="menuitemradio"
              aria-checked={l.code === lang}
              onClick={() => {
                setLang(l.code);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-panel-2 ${
                l.code === lang ? 'text-brand' : 'text-text'
              }`}
            >
              <span className="w-6 text-[10px] font-semibold text-muted">{l.short}</span>
              <span className="flex-1">{l.label}</span>
              {l.code === lang && <Check size={13} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
        active ? 'bg-panel-2 text-text' : 'text-muted hover:text-text'
      }`}
    >
      {children}
    </button>
  );
}
