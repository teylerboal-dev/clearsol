import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Flame,
  Globe,
  Loader2,
  QrCode,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  fetchMultiTokenPrices,
  fetchNewSolanaPools,
  fetchSolMarket,
  fetchTrendingSolanaTokens,
  searchSolanaTokens,
} from './lib/coingecko';
import { COPY, detectInitialLang, persistLang, type Lang } from './lib/i18n';
import { inspectSolanaAddress } from './lib/inspect';
import {
  formatCompactUsd,
  formatIsoAge,
  formatUsd,
  shortenAddress,
} from './lib/safety';
import { connectBrowserSolanaWallet, isValidSolanaAddress } from './lib/solana';
import { loadWatchlist, toggleWatchlistItem } from './lib/watchlist';
import type {
  AppSettings,
  DiscoveryToken,
  InspectionResult,
  SearchSuggestion,
  SolMarketData,
  WatchlistItem,
} from './lib/types';
import { TokenReportView } from './components/TokenReportView';
import { WalletReportView } from './components/WalletReportView';
import { SolanaPayCard } from './components/SolanaPayCard';

type HomeTaskMode = 'coin' | 'wallet' | 'pay';

const SAMPLE_WALLET = '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY';

const COIN_EXAMPLES = [
  { label: 'BONK', subEn: 'Meme coin', subZh: '热门模因币', address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { label: 'JUP', subEn: 'Jupiter', subZh: '主流币', address: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN' },
  { label: 'USDC', subEn: 'US Dollar coin', subZh: '美元稳定币', address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
];

export default function App() {
  const [lang, setLang] = useState<Lang>(() => detectInitialLang());
  const t = COPY[lang];

  const [taskMode, setTaskMode] = useState<HomeTaskMode>('coin');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [searchingNames, setSearchingNames] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  const [solMarket, setSolMarket] = useState<SolMarketData | null>(null);
  const [discoveryTab, setDiscoveryTab] = useState<'trending' | 'new'>('trending');
  const [trending, setTrending] = useState<DiscoveryToken[]>([]);
  const [newPools, setNewPools] = useState<DiscoveryToken[]>([]);
  const [loadingDiscovery, setLoadingDiscovery] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InspectionResult | null>(null);

  const [watchlist, setWatchlist] = useState<WatchlistItem[]>(() => loadWatchlist());
  const [watchlistPrices, setWatchlistPrices] = useState<
    Record<string, { priceUsd: number | null; change24h: number | null }>
  >({});

  const [connectedWallet, setConnectedWallet] = useState<string | null>(null);
  const [walletNotice, setWalletNotice] = useState<string | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<AppSettings>({
    coingeckoProKey: '',
    solanaRpcUrl: '',
  });

  const switchLang = () => {
    const next: Lang = lang === 'en' ? 'zh' : 'en';
    setLang(next);
    persistLang(next);
  };

  useEffect(() => {
    let active = true;
    setLoadingDiscovery(true);
    fetchSolMarket(settings)
      .then((m) => {
        if (active) setSolMarket(m);
      })
      .catch(() => {});
    fetchTrendingSolanaTokens(settings)
      .catch(() => [])
      .then((tList) => {
        if (!active) return;
        setTrending(tList);
        setLoadingDiscovery(false);
      });
    return () => {
      active = false;
    };
  }, [settings]);

  useEffect(() => {
    if (discoveryTab !== 'new' || newPools.length > 0) return;
    let active = true;
    setLoadingDiscovery(true);
    fetchNewSolanaPools(settings)
      .catch(() => [])
      .then((nList) => {
        if (!active) return;
        setNewPools(nList);
        setLoadingDiscovery(false);
      });
    return () => {
      active = false;
    };
  }, [discoveryTab, newPools.length, settings]);

  useEffect(() => {
    const tokenMints = watchlist.filter((w) => w.kind === 'token').map((w) => w.address);
    if (tokenMints.length === 0) return;
    let active = true;
    fetchMultiTokenPrices(tokenMints, settings)
      .then((map) => {
        if (!active) return;
        const next: Record<string, { priceUsd: number | null; change24h: number | null }> = {};
        map.forEach((v, k) => {
          next[k] = { priceUsd: v.priceUsd, change24h: v.change24h };
        });
        setWatchlistPrices(next);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [watchlist, settings]);

  useEffect(() => {
    const trimmed = query.trim();
    if (taskMode !== 'coin' || trimmed.length < 2 || isValidSolanaAddress(trimmed)) {
      setSuggestions([]);
      setSearchingNames(false);
      return;
    }
    let active = true;
    setSearchingNames(true);
    const timer = setTimeout(() => {
      searchSolanaTokens(trimmed, settings)
        .then((list) => {
          if (active) {
            setSuggestions(list);
            setDropdownOpen(list.length > 0);
          }
        })
        .catch(() => {
          if (active) setSuggestions([]);
        })
        .finally(() => {
          if (active) setSearchingNames(false);
        });
    }, 260);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, taskMode, settings]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const runInspect = useCallback(
    async (targetAddress: string) => {
      const trimmed = targetAddress.trim();
      if (!trimmed) return;
      setDropdownOpen(false);
      setSuggestions([]);
      setQuery(trimmed);
      setLoading(true);
      setError(null);
      setWalletNotice(null);
      try {
        let market = solMarket;
        if (!market) {
          market = await fetchSolMarket(settings).catch(() => null);
          if (market) setSolMarket(market);
        }
        const inspected = await inspectSolanaAddress(trimmed, market, settings);
        setResult(inspected);
        const url = new URL(window.location.href);
        url.searchParams.set('address', trimmed);
        window.history.replaceState({}, '', url.toString());
      } catch (e) {
        setResult(null);
        setError(
          e instanceof Error ? e.message : 'Something went wrong while inspecting that address.',
        );
      } finally {
        setLoading(false);
      }
    },
    [solMarket, settings],
  );

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get('address');
    if (initial && initial.trim()) {
      void runInspect(initial.trim());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    if (isValidSolanaAddress(trimmed)) {
      await runInspect(trimmed);
      return;
    }
    if (suggestions.length > 0) {
      await runInspect(suggestions[0].mint);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const found = await searchSolanaTokens(trimmed, settings);
      if (found.length > 0) {
        await runInspect(found[0].mint);
      } else {
        setLoading(false);
        setError(t.noTokenMatch(trimmed));
      }
    } catch {
      setLoading(false);
      setError(t.searchErr);
    }
  };

  const handleConnectWallet = async () => {
    setWalletNotice(null);
    try {
      const { address } = await connectBrowserSolanaWallet();
      setConnectedWallet(address);
      await runInspect(address);
    } catch (e) {
      setWalletNotice(e instanceof Error ? e.message : 'Could not connect wallet.');
    }
  };

  const resetHome = () => {
    setResult(null);
    setError(null);
    setQuery('');
    setDropdownOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('address');
    window.history.replaceState({}, '', url.toString());
  };

  const handleToggleWatchlist = () => {
    if (!result) return;
    const item =
      result.kind === 'token'
        ? {
            address: result.address,
            kind: 'token' as const,
            label: result.market.name,
            symbol: result.market.symbol,
            imageUrl: result.market.imageUrl,
          }
        : {
            address: result.address,
            kind: 'wallet' as const,
            label: `${t.walletTitle} ${shortenAddress(result.address, 4)}`,
            symbol: 'WALLET',
            imageUrl: null,
          };
    setWatchlist((prev) => toggleWatchlistItem(prev, item));
  };

  const removeFromWatchlist = (address: string) => {
    setWatchlist((prev) => toggleWatchlistItem(prev, { address, kind: 'token', label: '' }));
  };

  const isCurrentSaved = result ? watchlist.some((w) => w.address === result.address) : false;
  const activeFeed = discoveryTab === 'trending' ? trending : newPools;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <button type="button" className="brand" onClick={resetHome}>
            <span className="brand-mark">
              <ShieldCheck size={18} />
            </span>
            <span className="brand-name">ClearSol</span>
          </button>

          <div className="topbar-right">
            {solMarket && (
              <div className="sol-ticker tabular" title="Live Solana price from CoinGecko API">
                <span className="ticker-dot" />
                <span>SOL</span>
                <strong>{formatUsd(solMarket.priceUsd)}</strong>
                {solMarket.change24h !== null && (
                  <span className={solMarket.change24h >= 0 ? 'up-text' : 'down-text'}>
                    {solMarket.change24h >= 0 ? '+' : ''}
                    {solMarket.change24h.toFixed(1)}%
                  </span>
                )}
              </div>
            )}

            <button
              type="button"
              className="btn-outline"
              onClick={switchLang}
              title="Switch English / 中文"
            >
              <Globe size={15} />
              <span>{lang === 'en' ? '中文' : 'EN'}</span>
            </button>

            <button
              type="button"
              className={settingsOpen ? 'btn-outline active-outline' : 'btn-outline'}
              onClick={() => setSettingsOpen((o) => !o)}
              aria-expanded={settingsOpen}
              title="CoinGecko Pro API & Solana RPC settings"
            >
              <Settings2 size={15} />
              <span className="hide-xs">{t.apiBtn}</span>
            </button>

            <button type="button" className="btn-ink" onClick={handleConnectWallet}>
              <Wallet size={15} />
              <span>{connectedWallet ? shortenAddress(connectedWallet, 4) : t.connectWallet}</span>
            </button>
          </div>
        </div>

        {settingsOpen && (
          <div className="settings-drawer">
            <div className="container settings-inner">
              <div className="settings-intro">
                <strong>{t.settingsTitle}</strong>
                <span>{t.settingsDesc}</span>
              </div>
              <div className="settings-fields">
                <label className="field-inline">
                  <span>{t.cgKeyLabel}</span>
                  <input
                    type="password"
                    value={settings.coingeckoProKey}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, coingeckoProKey: e.target.value }))
                    }
                    placeholder="CG-xxxxxxxxxxxxxxxx"
                  />
                </label>
                <label className="field-inline">
                  <span>{t.rpcLabel}</span>
                  <input
                    type="url"
                    value={settings.solanaRpcUrl}
                    onChange={(e) => setSettings((s) => ({ ...s, solanaRpcUrl: e.target.value }))}
                    placeholder="https://mainnet.helius-rpc.com/?api-key=..."
                  />
                </label>
                <div className="settings-btns">
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => setSettings({ coingeckoProKey: '', solanaRpcUrl: '' })}
                  >
                    {t.reset}
                  </button>
                  <button
                    type="button"
                    className="btn-ink"
                    onClick={() => setSettingsOpen(false)}
                  >
                    {t.done}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="container main-content">
        {result && (
          <div className="back-bar">
            <button type="button" className="back-link" onClick={resetHome}>
              <ArrowLeft size={15} />
              <span>{t.backHome}</span>
            </button>
          </div>
        )}

        <section className={`hero ${result ? 'hero-compact' : ''}`}>
          {!result && (
            <>
              <h1 className="hero-title">{t.heroTitle}</h1>
              <p className="hero-lead">{t.heroLead}</p>

              {/* 3 Crystal-Clear Everyday Action Modes */}
              <div className="task-modes" role="tablist" aria-label="Choose what you want to do">
                <button
                  type="button"
                  role="tab"
                  aria-selected={taskMode === 'coin'}
                  className={taskMode === 'coin' ? 'task-mode active' : 'task-mode'}
                  onClick={() => setTaskMode('coin')}
                >
                  <ShieldCheck size={18} />
                  <div>
                    <strong>{t.modeCoin}</strong>
                    <span>{t.modeCoinSub}</span>
                  </div>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={taskMode === 'wallet'}
                  className={taskMode === 'wallet' ? 'task-mode active' : 'task-mode'}
                  onClick={() => setTaskMode('wallet')}
                >
                  <Wallet size={18} />
                  <div>
                    <strong>{t.modeWallet}</strong>
                    <span>{t.modeWalletSub}</span>
                  </div>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={taskMode === 'pay'}
                  className={taskMode === 'pay' ? 'task-mode active' : 'task-mode'}
                  onClick={() => setTaskMode('pay')}
                >
                  <QrCode size={18} />
                  <div>
                    <strong>{t.modePay}</strong>
                    <span>{t.modePaySub}</span>
                  </div>
                </button>
              </div>
            </>
          )}

          {(result || taskMode !== 'pay') && (
            <>
              <div className="search-wrap" ref={searchWrapRef}>
                <form className="search-bar" onSubmit={handleSubmit}>
                  <Search size={18} className="search-icon" />
                  <input
                    type="text"
                    value={query}
                    onFocus={() => {
                      if (suggestions.length > 0) setDropdownOpen(true);
                    }}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      !result && taskMode === 'wallet'
                        ? t.searchWalletPlaceholder
                        : t.searchCoinPlaceholder
                    }
                    aria-label={t.searchCoinPlaceholder}
                    spellCheck={false}
                    autoComplete="off"
                  />
                  {searchingNames && <Loader2 size={16} className="spin muted-spin" />}
                  {query && (
                    <button
                      type="button"
                      className="clear-btn"
                      onClick={() => {
                        setQuery('');
                        setSuggestions([]);
                        setDropdownOpen(false);
                      }}
                      aria-label="Clear search"
                    >
                      <X size={15} />
                    </button>
                  )}
                  <button type="submit" className="btn-check" disabled={loading || !query.trim()}>
                    {loading ? <Loader2 size={15} className="spin" /> : t.checkBtn}
                  </button>
                </form>

                {dropdownOpen && suggestions.length > 0 && (
                  <div className="autocomplete-menu" role="listbox" aria-label="Solana coin matches">
                    {suggestions.map((s) => (
                      <button
                        key={s.mint}
                        type="button"
                        role="option"
                        className="autocomplete-row"
                        onClick={() => void runInspect(s.mint)}
                      >
                        <div className="ac-left">
                          {s.imageUrl ? (
                            <img
                              src={s.imageUrl}
                              alt={s.symbol}
                              width={28}
                              height={28}
                              className="mini-avatar"
                            />
                          ) : (
                            <div className="mini-avatar fallback-avatar">{s.symbol.slice(0, 2)}</div>
                          )}
                          <div>
                            <div className="ac-title">
                              <strong>{s.symbol}</strong>
                              <span>{s.name}</span>
                            </div>
                            <div className="ac-mint mono">{shortenAddress(s.mint, 6)}</div>
                          </div>
                        </div>
                        <div className="ac-right tabular">
                          {s.priceUsd !== null && <strong>{formatUsd(s.priceUsd)}</strong>}
                          {s.liquidityUsd !== null && (
                            <span>
                              {t.colDepth} {formatCompactUsd(s.liquidityUsd)}
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="examples-row">
                {!result && taskMode === 'wallet' ? (
                  <button
                    type="button"
                    className="example-chip"
                    onClick={() => void runInspect(SAMPLE_WALLET)}
                  >
                    <strong>{t.sampleWalletBtn}</strong>
                    <span>{t.sampleWalletSub}</span>
                  </button>
                ) : (
                  <>
                    <span className="examples-label">{t.quickLabel}</span>
                    {COIN_EXAMPLES.map((ex) => (
                      <button
                        key={ex.address}
                        type="button"
                        className={`example-chip ${query === ex.address ? 'active' : ''}`}
                        onClick={() => void runInspect(ex.address)}
                      >
                        <strong>{ex.label}</strong>
                        <span>{lang === 'zh' ? ex.subZh : ex.subEn}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      className={`example-chip ${query === SAMPLE_WALLET ? 'active' : ''}`}
                      onClick={() => void runInspect(SAMPLE_WALLET)}
                    >
                      <strong>{lang === 'zh' ? '示例钱包' : 'Sample Wallet'}</strong>
                      <span>{lang === 'zh' ? '真实资产' : 'Real USD'}</span>
                    </button>
                  </>
                )}
              </div>
            </>
          )}

          {walletNotice && (
            <div className="banner-msg banner-warn" role="status">
              <AlertCircle size={16} />
              <span>{walletNotice}</span>
            </div>
          )}

          {error && (
            <div className="banner-msg banner-err" role="alert">
              <AlertCircle size={17} />
              <span>{error}</span>
            </div>
          )}
        </section>

        {loading && (
          <section className="panel loading-panel">
            <Loader2 size={24} className="spin" />
            <div>
              <strong>{t.loadingTitle}</strong>
              <p>{t.loadingSub}</p>
            </div>
          </section>
        )}

        {!loading && !result && taskMode === 'pay' && (
          <div className="home-workspace" style={{ marginBottom: 22 }}>
            <SolanaPayCard
              defaultRecipient={connectedWallet ?? ''}
              tokenSymbol="SOL"
              tokenPriceUsd={solMarket?.priceUsd ?? null}
              title={t.payStandaloneTitle}
              subtitle={t.payStandaloneSub}
              lang={lang}
              showDemoFill
            />
          </div>
        )}

        {!loading && result?.kind === 'token' && (
          <TokenReportView
            report={result}
            solMarket={solMarket}
            connectedWallet={connectedWallet}
            settings={settings}
            lang={lang}
            isSaved={isCurrentSaved}
            onToggleSave={handleToggleWatchlist}
            onInspectAddress={(addr) => void runInspect(addr)}
          />
        )}

        {!loading && result?.kind === 'wallet' && (
          <WalletReportView
            report={result}
            solMarket={solMarket}
            lang={lang}
            isSaved={isCurrentSaved}
            onToggleSave={handleToggleWatchlist}
            onInspectToken={(mint) => void runInspect(mint)}
          />
        )}

        {!loading && !result && (
          <div className="home-workspace">
            {watchlist.length > 0 && (
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2 className="panel-title">
                      <Bookmark size={17} />
                      {t.watchlistTitle}
                    </h2>
                    <p className="panel-sub">{t.watchlistSub}</p>
                  </div>
                </div>
                <div className="watchlist-grid">
                  {watchlist.map((item) => {
                    const live = watchlistPrices[item.address];
                    return (
                      <div key={item.address} className="watchlist-tile">
                        <button
                          type="button"
                          className="watchlist-main"
                          onClick={() => void runInspect(item.address)}
                        >
                          <div className="ac-left">
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.label}
                                width={28}
                                height={28}
                                className="mini-avatar"
                              />
                            ) : (
                              <div className="mini-avatar fallback-avatar">
                                {(item.symbol || item.label).slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <strong>{item.symbol || item.label}</strong>
                              <span className="wl-sub">{item.label}</span>
                            </div>
                          </div>
                          {live?.priceUsd !== undefined && live.priceUsd !== null && (
                            <div className="wl-price tabular">
                              <strong>{formatUsd(live.priceUsd)}</strong>
                              {live.change24h !== null && (
                                <span className={live.change24h >= 0 ? 'up-text' : 'down-text'}>
                                  {live.change24h >= 0 ? '+' : ''}
                                  {live.change24h.toFixed(1)}%
                                </span>
                              )}
                            </div>
                          )}
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => removeFromWatchlist(item.address)}
                          aria-label={`Remove ${item.label}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="panel discovery-panel">
              <div className="panel-head">
                <div>
                  <h2 className="panel-title">{t.discoveryTitle}</h2>
                  <p className="panel-sub">
                    {discoveryTab === 'trending' ? t.discoverySubTrending : t.discoverySubNew}
                  </p>
                </div>

                <div className="segmented" role="tablist" aria-label="Solana coin feed">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={discoveryTab === 'trending'}
                    className={discoveryTab === 'trending' ? 'seg-btn active' : 'seg-btn'}
                    onClick={() => setDiscoveryTab('trending')}
                  >
                    <Flame size={14} />
                    {t.tabTrending}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={discoveryTab === 'new'}
                    className={discoveryTab === 'new' ? 'seg-btn active' : 'seg-btn'}
                    onClick={() => setDiscoveryTab('new')}
                  >
                    <Sparkles size={14} />
                    {t.tabNew}
                  </button>
                </div>
              </div>

              {loadingDiscovery ? (
                <div className="table-loading">
                  <Loader2 size={18} className="spin" />
                  <span>{t.loadingPools}</span>
                </div>
              ) : (
                <div className="discovery-table-wrap">
                  <table className="discovery-table">
                    <thead>
                      <tr>
                        <th>{t.colCoin}</th>
                        <th className="num-col">{t.colPrice}</th>
                        <th className="num-col">{t.col24h}</th>
                        <th className="num-col">{t.colDepth}</th>
                        <th className="num-col hide-sm">{t.colVol}</th>
                        <th className="num-col hide-sm">
                          {discoveryTab === 'new' ? t.colLaunched : t.colDex}
                        </th>
                        <th />
                      </tr>
                    </thead>
                    <tbody className="tabular">
                      {activeFeed.map((tok) => (
                        <tr
                          key={tok.mint}
                          className="clickable-row"
                          onClick={() => void runInspect(tok.mint)}
                        >
                          <td>
                            <div className="ac-left">
                              {tok.imageUrl ? (
                                <img
                                  src={tok.imageUrl}
                                  alt={tok.symbol}
                                  width={30}
                                  height={30}
                                  className="mini-avatar"
                                />
                              ) : (
                                <div className="mini-avatar fallback-avatar">
                                  {tok.symbol.slice(0, 2)}
                                </div>
                              )}
                              <div>
                                <div className="disc-sym">{tok.symbol}</div>
                                <div className="disc-name">{tok.name}</div>
                              </div>
                            </div>
                          </td>
                          <td className="num-col">{formatUsd(tok.priceUsd)}</td>
                          <td className="num-col">
                            {tok.change24h !== null ? (
                              <span className={tok.change24h >= 0 ? 'up-text' : 'down-text'}>
                                {tok.change24h >= 0 ? '+' : ''}
                                {tok.change24h.toFixed(1)}%
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="num-col">{formatCompactUsd(tok.liquidityUsd)}</td>
                          <td className="num-col hide-sm">{formatCompactUsd(tok.volume24hUsd)}</td>
                          <td className="num-col hide-sm muted-cell">
                            {discoveryTab === 'new'
                              ? formatIsoAge(tok.poolCreatedAt, lang)
                              : tok.dex || 'Solana DEX'}
                          </td>
                          <td className="action-col">
                            <span className="row-cta">
                              {t.rowAction} <ArrowRight size={13} />
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <span>
            <strong>ClearSol</strong> — {t.footerTag}
          </span>
          <span>
            {t.footerAttrPre}{' '}
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
              CoinGecko API
            </a>{' '}
            {t.footerAttrPost}
          </span>
        </div>
      </footer>
    </div>
  );
}
