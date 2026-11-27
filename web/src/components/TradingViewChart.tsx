import { memo, useEffect, useId, useRef } from 'react';

// Widget gratuito "Advanced Chart" de TradingView, con datos del exchange Bitget (prefijo BITGET:).
declare global {
  interface Window {
    TradingView?: { widget: new (opts: Record<string, unknown>) => unknown };
  }
}

let scriptPromise: Promise<void> | null = null;
function loadTradingView(): Promise<void> {
  if (window.TradingView) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://s3.tradingview.com/tv.js';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        scriptPromise = null;
        reject(new Error('No se pudo cargar TradingView'));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

function TradingViewChart({
  symbol,
  interval = '60',
  locale = 'es',
  errorText = 'TradingView error',
}: {
  symbol: string;
  interval?: string;
  locale?: string;
  errorText?: string;
}) {
  const rawId = useId();
  const id = `tv_${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    loadTradingView()
      .then(() => {
        if (cancelled || !ref.current || !window.TradingView) return;
        ref.current.innerHTML = '';
        new window.TradingView.widget({
          container_id: id,
          autosize: true,
          symbol,
          interval,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          theme: 'dark',
          style: '1',
          locale,
          toolbar_bg: '#15171c',
          backgroundColor: '#0b0d10',
          gridColor: 'rgba(38,42,51,0.6)',
          allow_symbol_change: true,
          hide_side_toolbar: false,
          withdateranges: true,
          save_image: false,
        });
      })
      .catch(() => {
        if (ref.current) {
          const div = document.createElement('div');
          div.style.cssText = 'padding:16px;color:#8a909c;font-size:12px';
          div.textContent = errorText;
          ref.current.replaceChildren(div);
        }
      });
    return () => {
      cancelled = true;
      if (ref.current) ref.current.innerHTML = '';
    };
  }, [id, symbol, interval, locale, errorText]);

  return <div id={id} ref={ref} className="h-full w-full" />;
}

export default memo(TradingViewChart);
