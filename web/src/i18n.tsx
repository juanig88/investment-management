import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { loadJSON, saveJSON } from './storage';

export type Lang = 'es' | 'en' | 'pt';

export const LANGS: { code: Lang; label: string; short: string }[] = [
  { code: 'es', label: 'Español', short: 'ES' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'pt', label: 'Português', short: 'PT' },
];

const LOCALES: Record<Lang, string> = { es: 'es-AR', en: 'en-US', pt: 'pt-BR' };

// ---------------- Diccionarios ----------------
// El español es la referencia: inglés y portugués deben tener exactamente las mismas claves.

const es = {
  loading: 'Cargando portafolio…',
  language: 'Idioma',

  // Header
  brandMy: 'Mi',
  brandPortfolio: 'Portafolio',
  tabDashboard: 'Dashboard',
  tabWorkspace: 'Workspace',
  updatedAt: 'Actualizado {time}',
  storedExecs: '{n} ejecuciones guardadas',
  lastSync: 'Última sincronización: {time}',
  refreshTitle: 'Refrescar precios y saldos',
  sync: 'Sincronizar',
  syncing: 'Sincronizando…',
  syncTitle: 'Descargar historial de compras de Bitget a la base local',

  // Resumen
  totalEquity: 'Patrimonio total',
  totalEquityHint: 'Cuenta UTA + Funding + Earn',
  spotCrypto: 'Activos en spot',
  stablesHint: 'Stablecoins: {v}',
  unrealSpot: 'P&L no realizado spot ({m})',
  realSpot: 'P&L realizado spot ({m})',
  methodAvg: 'Prom. ponderado',
  methodFifo: 'FIFO',
  methodBoth: 'Ambos',
  fifoHint: 'FIFO: {v}',
  realHint: 'Últimos 90 días + historial local',
  futuresEarn: 'Futuros / Earn',
  earnHint: 'Earn: {v} · intereses {p}',

  // Spot
  spotTitle: 'Spot',
  assetsCount: '{n} activos',
  showClosed: 'Mostrar cerradas',
  colAsset: 'Activo',
  colFirstBuy: '1ª compra',
  colLastBuy: 'Últ. compra',
  colQty: 'Cantidad',
  colPrice: 'Precio actual',
  colValue: 'Valor',
  colAvgPrice: 'Precio prom.',
  colPnlAvg: 'P&L (prom.)',
  colFifoPrice: 'Precio FIFO',
  colPnlFifo: 'P&L (FIFO)',
  colActions: 'Acciones',
  noSpot: 'No hay activos spot.',
  stockBadge: 'Acción',
  stockBadgeTitle: 'Acción tokenizada Reality de Bitget',
  change24h: '{v} 24h',
  actChart: 'Abrir gráfico en el workspace',
  actAdd: 'Agregar al workspace sin cambiar de pestaña',
  actBitget: 'Abrir el par en Bitget',
  vsBuy: 'vs compra',
  vsSell: 'vs venta',
  prevBuyAt: 'Compra anterior a {p}',
  prevSellAt: 'Venta anterior a {p}',
  qtyTrading: 'Trading {q}',
  qtyFunding: 'Funding {q}',
  qtyEarn: 'Earn {q}',
  untrackedTitle:
    '{q} sin historial de compra (depósito, compra de más de 90 días, conversión, etc.). El P&L se calcula solo sobre lo comprado registrado ({t}).',
  histDiffTitle: 'Según el historial deberías tener {t} (puede haber retiros o transferencias). El P&L usa esa cantidad.',
  untrackedShort: '{q} sin costo',
  histShort: 'hist: {q}',
  noOps: 'No hay operaciones de compra/venta registradas para {coin} en el historial local (la API solo devuelve los últimos 90 días).',
  realizedAvg: 'Realizado (prom.):',
  realizedFifo: 'Realizado (FIFO):',
  openCostAvg: 'Costo abierto (prom.):',
  approxNote: '≈ algunas conversiones a USD usan el precio actual',
  dDate: 'Fecha',
  dType: 'Tipo',
  dPairSource: 'Par / origen',
  dQty: 'Cantidad',
  dExecPrice: 'Precio ejec.',
  dUnitCost: 'Costo/unid. USD',
  dTotal: 'Total USD',
  dFee: 'Comisión',
  dVsPrev: 'Vs. op. anterior',
  dSince: 'Precio desde entonces',
  dRemaining: 'Restante (FIFO)',
  dProfit: 'Ganancia',
  buy: 'Compra',
  sell: 'Venta',
  sold: 'vendida',
  avgTitle: 'Prom. ponderado: {v}',
  realizedFifoShort: 'realiz. FIFO',
  srcSpot: 'Spot',
  srcFunding: 'Compra rápida',
  srcIpo: 'IPO Prime',
  kindSpot: 'Spot',
  kindUnderlying: 'Acción subyacente',
  kindPerp: 'Perpetuo',

  // Seguimiento compra / venta
  swingTitle: 'Seguimiento de compra / venta',
  swingSubtitle: 'Variación del precio desde tu última compra y tu última venta',
  colLastBuyOp: 'Última compra',
  sinceBuy: 'Desde la compra',
  colLastSellOp: 'Última venta',
  sinceSell: 'Desde la venta',
  reading: 'Lectura',
  realized: 'Realizado',
  noPosition: 'Sin posición',
  inPortfolio: 'En cartera',
  fellSinceSell: 'Bajó {v} desde tu venta',
  roseSinceSell: 'Subió {v} desde tu venta',
  upSinceBuy: 'Arriba {v} desde tu compra',
  downSinceBuy: 'Abajo {v} desde tu compra',

  // Futuros
  futuresTitle: 'Futuros',
  openPositions: '{n} posiciones abiertas',
  fContract: 'Contrato',
  fOpened: 'Apertura',
  fSize: 'Tamaño',
  fEntry: 'Precio entrada',
  fMark: 'Precio marca',
  fLiq: 'Liquidación',
  fMargin: 'Margen',
  fUnreal: 'P&L no realizado',
  fLong: 'Long',
  fShort: 'Short',
  fCrossed: 'Cruzado',
  fIsolated: 'Aislado',
  fRealized: 'Realizado:',
  fFunding: 'Funding acumulado:',
  fNoOps: 'Sin ejecuciones en el historial local para esta posición.',
  fOperation: 'Operación',
  fClosePnl: 'P&L cierre',
  fOpen: 'abrir',
  fClose: 'cerrar',

  // Earn
  earnTitle: 'Earn',
  productsCount: '{n} productos',
  eType: 'Tipo',
  eAmount: 'Cantidad',
  eValue: 'Valor',
  eApy: 'APY actual',
  eYesterday: 'Interés ayer',
  eTotal: 'Interés total',
  eFlexible: 'Flexible',
  eFixed: 'Plazo fijo',
  eDays: '{n} días',

  // Workspace
  wsPlaceholder: 'Par, ej. ETHUSDT',
  wsSpot: 'Spot',
  wsPerp: 'Perpetuo',
  wsAdd: 'Agregar',
  wsMyAssets: 'Mis activos:',
  wsArrange: 'Ordenar',
  wsArrangeTitle: 'Acomodar todas las ventanas en grilla',
  wsCloseAll: 'Cerrar todo',
  wsCloseAllTitle: 'Cerrar todas las ventanas',
  wsEmpty: 'Tu workspace está vacío.',
  wsEmptyHint: 'Agregá un par arriba, o usá el botón de gráfico en el Dashboard.',
  wsOpenBitget: 'Abrir en Bitget',
  wsCloseWindow: 'Cerrar ventana',
  tvError: 'No se pudo cargar el gráfico de TradingView (¿sin conexión?).',

  // Avisos y errores del backend
  w_apiError: '{source}: {message}',
  w_unmatchedFunding:
    '{n} movimiento(s) de compra/venta en Funding no se pudieron emparejar con su pago en stablecoin (posible convert entre dos criptos); no se incluyen en el costo.',
  w_noHistory: 'Todavía no hay historial de compras en la base local. Usá "Sincronizar" para descargarlo.',
  src_accountUta: 'Saldos cuenta UTA',
  src_accountFunding: 'Saldos cuenta Funding',
  src_earnFlexible: 'Earn flexible',
  src_earnFixed: 'Earn a plazo fijo',
  src_spotPrices: 'Precios spot',
  src_positions: 'Posiciones {cat}',
  err_missingCredentials: 'Faltan variables en el archivo .env: {vars}. Copiá .env.example a .env y completalo (ver README).',
};

export type DictKey = keyof typeof es;
type Dict = Record<DictKey, string>;

const en: Dict = {
  loading: 'Loading portfolio…',
  language: 'Language',

  brandMy: 'My',
  brandPortfolio: 'Portfolio',
  tabDashboard: 'Dashboard',
  tabWorkspace: 'Workspace',
  updatedAt: 'Updated {time}',
  storedExecs: '{n} executions stored',
  lastSync: 'Last sync: {time}',
  refreshTitle: 'Refresh prices and balances',
  sync: 'Sync',
  syncing: 'Syncing…',
  syncTitle: 'Download your Bitget trade history into the local database',

  totalEquity: 'Total equity',
  totalEquityHint: 'UTA account + Funding + Earn',
  spotCrypto: 'Spot assets',
  stablesHint: 'Stablecoins: {v}',
  unrealSpot: 'Spot unrealized P&L ({m})',
  realSpot: 'Spot realized P&L ({m})',
  methodAvg: 'Weighted avg.',
  methodFifo: 'FIFO',
  methodBoth: 'Both',
  fifoHint: 'FIFO: {v}',
  realHint: 'Last 90 days + local history',
  futuresEarn: 'Futures / Earn',
  earnHint: 'Earn: {v} · interest {p}',

  spotTitle: 'Spot',
  assetsCount: '{n} assets',
  showClosed: 'Show closed',
  colAsset: 'Asset',
  colFirstBuy: 'First buy',
  colLastBuy: 'Last buy',
  colQty: 'Quantity',
  colPrice: 'Current price',
  colValue: 'Value',
  colAvgPrice: 'Avg. price',
  colPnlAvg: 'P&L (avg.)',
  colFifoPrice: 'FIFO price',
  colPnlFifo: 'P&L (FIFO)',
  colActions: 'Actions',
  noSpot: 'No spot assets.',
  stockBadge: 'Stock',
  stockBadgeTitle: 'Bitget Reality tokenized stock',
  change24h: '{v} 24h',
  actChart: 'Open chart in the workspace',
  actAdd: 'Add to workspace without switching tabs',
  actBitget: 'Open the pair on Bitget',
  vsBuy: 'vs buy',
  vsSell: 'vs sell',
  prevBuyAt: 'Previous buy at {p}',
  prevSellAt: 'Previous sell at {p}',
  qtyTrading: 'Trading {q}',
  qtyFunding: 'Funding {q}',
  qtyEarn: 'Earn {q}',
  untrackedTitle:
    '{q} without purchase history (deposit, purchase older than 90 days, conversion, etc.). P&L is calculated only on recorded purchases ({t}).',
  histDiffTitle: 'According to your history you should hold {t} (there may be withdrawals or transfers). P&L uses that quantity.',
  untrackedShort: '{q} no cost',
  histShort: 'hist: {q}',
  noOps: 'No buy/sell operations recorded for {coin} in the local history (the API only returns the last 90 days).',
  realizedAvg: 'Realized (avg.):',
  realizedFifo: 'Realized (FIFO):',
  openCostAvg: 'Open cost (avg.):',
  approxNote: '≈ some USD conversions use the current price',
  dDate: 'Date',
  dType: 'Type',
  dPairSource: 'Pair / source',
  dQty: 'Quantity',
  dExecPrice: 'Exec. price',
  dUnitCost: 'Unit cost USD',
  dTotal: 'Total USD',
  dFee: 'Fee',
  dVsPrev: 'Vs. previous op.',
  dSince: 'Price since then',
  dRemaining: 'Remaining (FIFO)',
  dProfit: 'Profit',
  buy: 'Buy',
  sell: 'Sell',
  sold: 'sold',
  avgTitle: 'Weighted avg.: {v}',
  realizedFifoShort: 'realized FIFO',
  srcSpot: 'Spot',
  srcFunding: 'Quick buy',
  srcIpo: 'IPO Prime',
  kindSpot: 'Spot',
  kindUnderlying: 'Underlying stock',
  kindPerp: 'Perpetual',

  swingTitle: 'Buy / sell tracking',
  swingSubtitle: 'Price change since your last buy and your last sell',
  colLastBuyOp: 'Last buy',
  sinceBuy: 'Since buy',
  colLastSellOp: 'Last sell',
  sinceSell: 'Since sell',
  reading: 'Reading',
  realized: 'Realized',
  noPosition: 'No position',
  inPortfolio: 'Holding',
  fellSinceSell: 'Down {v} since your sell',
  roseSinceSell: 'Up {v} since your sell',
  upSinceBuy: 'Up {v} since your buy',
  downSinceBuy: 'Down {v} since your buy',

  futuresTitle: 'Futures',
  openPositions: '{n} open positions',
  fContract: 'Contract',
  fOpened: 'Opened',
  fSize: 'Size',
  fEntry: 'Entry price',
  fMark: 'Mark price',
  fLiq: 'Liquidation',
  fMargin: 'Margin',
  fUnreal: 'Unrealized P&L',
  fLong: 'Long',
  fShort: 'Short',
  fCrossed: 'Cross',
  fIsolated: 'Isolated',
  fRealized: 'Realized:',
  fFunding: 'Accumulated funding:',
  fNoOps: 'No executions in the local history for this position.',
  fOperation: 'Operation',
  fClosePnl: 'Close P&L',
  fOpen: 'open',
  fClose: 'close',

  earnTitle: 'Earn',
  productsCount: '{n} products',
  eType: 'Type',
  eAmount: 'Amount',
  eValue: 'Value',
  eApy: 'Current APY',
  eYesterday: "Yesterday's interest",
  eTotal: 'Total interest',
  eFlexible: 'Flexible',
  eFixed: 'Fixed term',
  eDays: '{n} days',

  wsPlaceholder: 'Pair, e.g. ETHUSDT',
  wsSpot: 'Spot',
  wsPerp: 'Perpetual',
  wsAdd: 'Add',
  wsMyAssets: 'My assets:',
  wsArrange: 'Arrange',
  wsArrangeTitle: 'Arrange all windows in a grid',
  wsCloseAll: 'Close all',
  wsCloseAllTitle: 'Close all windows',
  wsEmpty: 'Your workspace is empty.',
  wsEmptyHint: 'Add a pair above, or use the chart button on the Dashboard.',
  wsOpenBitget: 'Open on Bitget',
  wsCloseWindow: 'Close window',
  tvError: 'Could not load the TradingView chart (offline?).',

  w_apiError: '{source}: {message}',
  w_unmatchedFunding:
    '{n} Funding buy/sell record(s) could not be matched with their stablecoin payment (possibly a crypto-to-crypto convert); they are not included in the cost.',
  w_noHistory: 'There is no purchase history in the local database yet. Use "Sync" to download it.',
  src_accountUta: 'UTA account balances',
  src_accountFunding: 'Funding account balances',
  src_earnFlexible: 'Flexible Earn',
  src_earnFixed: 'Fixed-term Earn',
  src_spotPrices: 'Spot prices',
  src_positions: '{cat} positions',
  err_missingCredentials: 'Missing variables in the .env file: {vars}. Copy .env.example to .env and fill it in (see README).',
};

const pt: Dict = {
  loading: 'Carregando portfólio…',
  language: 'Idioma',

  brandMy: 'Meu',
  brandPortfolio: 'Portfólio',
  tabDashboard: 'Dashboard',
  tabWorkspace: 'Workspace',
  updatedAt: 'Atualizado {time}',
  storedExecs: '{n} execuções salvas',
  lastSync: 'Última sincronização: {time}',
  refreshTitle: 'Atualizar preços e saldos',
  sync: 'Sincronizar',
  syncing: 'Sincronizando…',
  syncTitle: 'Baixar o histórico de compras da Bitget para o banco local',

  totalEquity: 'Patrimônio total',
  totalEquityHint: 'Conta UTA + Funding + Earn',
  spotCrypto: 'Ativos no spot',
  stablesHint: 'Stablecoins: {v}',
  unrealSpot: 'P&L não realizado spot ({m})',
  realSpot: 'P&L realizado spot ({m})',
  methodAvg: 'Média ponderada',
  methodFifo: 'FIFO',
  methodBoth: 'Ambos',
  fifoHint: 'FIFO: {v}',
  realHint: 'Últimos 90 dias + histórico local',
  futuresEarn: 'Futuros / Earn',
  earnHint: 'Earn: {v} · juros {p}',

  spotTitle: 'Spot',
  assetsCount: '{n} ativos',
  showClosed: 'Mostrar encerradas',
  colAsset: 'Ativo',
  colFirstBuy: '1ª compra',
  colLastBuy: 'Últ. compra',
  colQty: 'Quantidade',
  colPrice: 'Preço atual',
  colValue: 'Valor',
  colAvgPrice: 'Preço médio',
  colPnlAvg: 'P&L (média)',
  colFifoPrice: 'Preço FIFO',
  colPnlFifo: 'P&L (FIFO)',
  colActions: 'Ações',
  noSpot: 'Não há ativos spot.',
  stockBadge: 'Ação',
  stockBadgeTitle: 'Ação tokenizada Reality da Bitget',
  change24h: '{v} 24h',
  actChart: 'Abrir gráfico no workspace',
  actAdd: 'Adicionar ao workspace sem trocar de aba',
  actBitget: 'Abrir o par na Bitget',
  vsBuy: 'vs compra',
  vsSell: 'vs venda',
  prevBuyAt: 'Compra anterior a {p}',
  prevSellAt: 'Venda anterior a {p}',
  qtyTrading: 'Trading {q}',
  qtyFunding: 'Funding {q}',
  qtyEarn: 'Earn {q}',
  untrackedTitle:
    '{q} sem histórico de compra (depósito, compra com mais de 90 dias, conversão etc.). O P&L é calculado apenas sobre as compras registradas ({t}).',
  histDiffTitle: 'Segundo o histórico, você deveria ter {t} (pode haver saques ou transferências). O P&L usa essa quantidade.',
  untrackedShort: '{q} sem custo',
  histShort: 'hist: {q}',
  noOps: 'Não há operações de compra/venda registradas para {coin} no histórico local (a API só retorna os últimos 90 dias).',
  realizedAvg: 'Realizado (média):',
  realizedFifo: 'Realizado (FIFO):',
  openCostAvg: 'Custo em aberto (média):',
  approxNote: '≈ algumas conversões para USD usam o preço atual',
  dDate: 'Data',
  dType: 'Tipo',
  dPairSource: 'Par / origem',
  dQty: 'Quantidade',
  dExecPrice: 'Preço exec.',
  dUnitCost: 'Custo/unid. USD',
  dTotal: 'Total USD',
  dFee: 'Taxa',
  dVsPrev: 'Vs. op. anterior',
  dSince: 'Preço desde então',
  dRemaining: 'Restante (FIFO)',
  dProfit: 'Lucro',
  buy: 'Compra',
  sell: 'Venda',
  sold: 'vendida',
  avgTitle: 'Média ponderada: {v}',
  realizedFifoShort: 'realiz. FIFO',
  srcSpot: 'Spot',
  srcFunding: 'Compra rápida',
  srcIpo: 'IPO Prime',
  kindSpot: 'Spot',
  kindUnderlying: 'Ação subjacente',
  kindPerp: 'Perpétuo',

  swingTitle: 'Acompanhamento de compra / venda',
  swingSubtitle: 'Variação do preço desde sua última compra e sua última venda',
  colLastBuyOp: 'Última compra',
  sinceBuy: 'Desde a compra',
  colLastSellOp: 'Última venda',
  sinceSell: 'Desde a venda',
  reading: 'Leitura',
  realized: 'Realizado',
  noPosition: 'Sem posição',
  inPortfolio: 'Em carteira',
  fellSinceSell: 'Caiu {v} desde sua venda',
  roseSinceSell: 'Subiu {v} desde sua venda',
  upSinceBuy: 'Alta de {v} desde sua compra',
  downSinceBuy: 'Queda de {v} desde sua compra',

  futuresTitle: 'Futuros',
  openPositions: '{n} posições abertas',
  fContract: 'Contrato',
  fOpened: 'Abertura',
  fSize: 'Tamanho',
  fEntry: 'Preço de entrada',
  fMark: 'Preço de marcação',
  fLiq: 'Liquidação',
  fMargin: 'Margem',
  fUnreal: 'P&L não realizado',
  fLong: 'Long',
  fShort: 'Short',
  fCrossed: 'Cruzada',
  fIsolated: 'Isolada',
  fRealized: 'Realizado:',
  fFunding: 'Funding acumulado:',
  fNoOps: 'Sem execuções no histórico local para esta posição.',
  fOperation: 'Operação',
  fClosePnl: 'P&L fechamento',
  fOpen: 'abrir',
  fClose: 'fechar',

  earnTitle: 'Earn',
  productsCount: '{n} produtos',
  eType: 'Tipo',
  eAmount: 'Quantidade',
  eValue: 'Valor',
  eApy: 'APY atual',
  eYesterday: 'Juros de ontem',
  eTotal: 'Juros totais',
  eFlexible: 'Flexível',
  eFixed: 'Prazo fixo',
  eDays: '{n} dias',

  wsPlaceholder: 'Par, ex. ETHUSDT',
  wsSpot: 'Spot',
  wsPerp: 'Perpétuo',
  wsAdd: 'Adicionar',
  wsMyAssets: 'Meus ativos:',
  wsArrange: 'Organizar',
  wsArrangeTitle: 'Organizar todas as janelas em grade',
  wsCloseAll: 'Fechar tudo',
  wsCloseAllTitle: 'Fechar todas as janelas',
  wsEmpty: 'Seu workspace está vazio.',
  wsEmptyHint: 'Adicione um par acima ou use o botão de gráfico no Dashboard.',
  wsOpenBitget: 'Abrir na Bitget',
  wsCloseWindow: 'Fechar janela',
  tvError: 'Não foi possível carregar o gráfico do TradingView (sem conexão?).',

  w_apiError: '{source}: {message}',
  w_unmatchedFunding:
    '{n} movimento(s) de compra/venda no Funding não puderam ser pareados com o pagamento em stablecoin (possível conversão entre duas criptos); não são incluídos no custo.',
  w_noHistory: 'Ainda não há histórico de compras no banco local. Use "Sincronizar" para baixá-lo.',
  src_accountUta: 'Saldos da conta UTA',
  src_accountFunding: 'Saldos da conta Funding',
  src_earnFlexible: 'Earn flexível',
  src_earnFixed: 'Earn a prazo fixo',
  src_spotPrices: 'Preços spot',
  src_positions: 'Posições {cat}',
  err_missingCredentials: 'Faltam variáveis no arquivo .env: {vars}. Copie .env.example para .env e preencha-o (veja o README).',
};

const DICTS: Record<Lang, Dict> = { es, en, pt };

// ---------------- Estado global de idioma ----------------

function detectLang(): Lang {
  const saved = loadJSON<Lang | null>('lang', null);
  if (saved && saved in DICTS) return saved;
  const nav = (navigator.language || 'es').slice(0, 2).toLowerCase();
  return nav === 'en' || nav === 'pt' ? nav : 'es';
}

// Variable de módulo para que los formateadores (format.ts) usen el locale actual.
let currentLang: Lang = detectLang();
document.documentElement.lang = currentLang;
export const getLocale = () => LOCALES[currentLang];
export const getLang = () => currentLang;

export type TFn = (key: DictKey, vars?: Record<string, string | number>) => string;

function translate(lang: Lang, key: DictKey, vars?: Record<string, string | number>): string {
  const s = DICTS[lang][key] ?? DICTS.es[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (_, k: string) => (vars[k] != null ? String(vars[k]) : `{${k}}`)) : s;
}

/** Traduce una clave que viene del backend (avisos); si no existe, devuelve el texto tal cual. */
export function isDictKey(k: string): k is DictKey {
  return k in es;
}

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: TFn;
}

const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(currentLang);

  const setLang = useCallback((l: Lang) => {
    currentLang = l;
    saveJSON('lang', l);
    document.documentElement.lang = l;
    setLangState(l);
  }, []);

  const value = useMemo<Ctx>(() => {
    currentLang = lang;
    return { lang, setLang, t: (key, vars) => translate(lang, key, vars) };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n debe usarse dentro de I18nProvider');
  return ctx;
}
