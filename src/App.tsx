import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Loader2,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { fetchSolMarket, fetchTrendingSolanaTokens } from './lib/coingecko';
import { inspectSolanaAddress } from './lib/inspect';
import { formatCompactUsd, formatUsd, shortenAddress } from './lib/safety';
import { connectBrowserSolanaWallet } from './lib/solana';
import type {
  AppSettings,
  InspectionResult,
  SolMarketData,
  TrendingToken,
} from './lib/types';
import { TokenReportView } from './components/TokenReportView';
import { WalletReportView } from './components/WalletReportView';

const EXAMPLES = [
  { label: 'BONK', sub: 'Token', address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { label: 'JUP', sub: 'Token', address: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN' },
  { label: 'USDC', sub: 'Stablecoin', address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
  { label: "Toly's Wallet", sub: 'Wallet', address: '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY' },
];

export default function App() {
  const [query, setQuery] = useState('');
  const [solMarket, setSolMarket] = useState<SolMarketData | null>(null);
  const [trending, setTrending] = useState<TrendingToken[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InspectionResult | null>(null);

  const [connectedWallet, setConnectedWallet] = useState<string | null>(null);
  const [walletNotice, setWalletNotice] = useState<string | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<AppSettings>({
    coingeckoProKey: '',
    solanaRpcUrl: '',
  });

  useEffect(() => {
    let active = true;
    fetchSolMarket(settings)
      .then((m) => {
        if (active) setSolMarket(m);
      })
      .catch(() => {});
    fetchTrendingSolanaTokens(settings)
      .then((list) => {
        if (active) setTrending(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [settings]);

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get('address');
    if (initial && initial.trim()) {
      void runInspect(initial.trim());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runInspect = useCallback(
    async (targetAddress: string) => {
      const trimmed = targetAddress.trim();
      if (!trimmed) return;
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
        setError(e instanceof Error ? e.message : 'Something went wrong while inspecting that address.');
      } finally {
        setLoading(false);
      }
    },
    [solMarket, settings],
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runInspect(query);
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

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <button
            type="button"
            className="brand"
            onClick={() => {
              setResult(null);
              setError(null);
              setQuery('');
            }}
          >
            <span className="brand-mark">
              <ShieldCheck size={20} />
            </span>
            <span className="brand-name">ClearSol</span>
          </button>

          <div className="topbar-right">
            {solMarket && (
              <div className="sol-ticker" title="Live Solana price from CoinGecko API">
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
              className="btn-secondary icon-only-sm"
              onClick={() => setSettingsOpen(true)}
              title="API & RPC settings"
            >
              <Settings2 size={16} />
              <span className="hide-xs">API</span>
            </button>

            <button type="button" className="btn-primary" onClick={handleConnectWallet}>
              <Wallet size={16} />
              <span>{connectedWallet ? shortenAddress(connectedWallet, 4) : 'Connect Wallet'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="container main-content">
        <section className={`hero ${result ? 'hero-compact' : ''}`}>
          {!result && (
            <>
              <div className="eyebrow">
                <Sparkles size={14} />
                <span>Built for everyday Solana users · Powered by CoinGecko API</span>
              </div>
              <h1>Understand any Solana token or wallet in plain English.</h1>
              <p className="hero-lead">
                Paste any Solana address to see if a token is safe, what a wallet holds in real US dollars, or create a 1-tap Solana Pay QR code — zero jargon.
              </p>
            </>
          )}

          <form className="search-bar" onSubmit={handleSubmit}>
            <Search size={19} className="search-icon" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Paste any Solana token mint or wallet address…"
              aria-label="Solana token or wallet address"
              spellCheck={false}
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                className="clear-btn"
                onClick={() => setQuery('')}
                aria-label="Clear address"
              >
                <X size={16} />
              </button>
            )}
            <button type="submit" className="btn-search" disabled={loading || !query.trim()}>
              {loading ? <Loader2 size={16} className="spin" /> : 'Check'}
            </button>
          </form>

          <div className="examples-row">
            <span className="examples-label">Try an example:</span>
            {EXAMPLES.map((ex) => (
              <button
                key={ex.address}
                type="button"
                className={`example-chip ${query === ex.address ? 'active' : ''}`}
                onClick={() => void runInspect(ex.address)}
              >
                <strong>{ex.label}</strong>
                <span>{ex.sub}</span>
              </button>
            ))}
          </div>

          {walletNotice && (
            <div className="notice-banner" role="status">
              <AlertCircle size={16} />
              <span>{walletNotice}</span>
            </div>
          )}

          {error && (
            <div className="error-banner" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}
        </section>

        {loading && (
          <section className="card loading-card">
            <Loader2 size={28} className="spin loading-spinner" />
            <div>
              <strong>Checking Solana Mainnet &amp; CoinGecko live data…</strong>
              <p>Verifying on-chain contract permissions, liquidity pools, and real-time USD prices.</p>
            </div>
          </section>
        )}

        {!loading && result?.kind === 'token' && (
          <TokenReportView report={result} solMarket={solMarket} connectedWallet={connectedWallet} />
        )}

        {!loading && result?.kind === 'wallet' && (
          <WalletReportView
            report={result}
            solMarket={solMarket}
            onInspectToken={(mint) => void runInspect(mint)}
          />
        )}

        {!loading && !result && (
          <>
            {trending.length > 0 && (
              <section className="trending-section">
                <div className="section-heading">
                  <TrendingUp size={17} />
                  <h2>Trending on Solana right now</h2>
                  <span className="section-meta">Live from CoinGecko Onchain · Tap to safety-check</span>
                </div>
                <div className="trending-grid">
                  {trending.map((tok) => (
                    <button
                      key={tok.mint}
                      type="button"
                      className="trending-card"
                      onClick={() => void runInspect(tok.mint)}
                    >
                      <div className="trending-top">
                        {tok.imageUrl ? (
                          <img src={tok.imageUrl} alt={tok.symbol} width={30} height={30} className="mini-avatar" />
                        ) : (
                          <div className="mini-avatar fallback-avatar">{tok.symbol.slice(0, 2).toUpperCase()}</div>
                        )}
                        <div className="trending-names">
                          <strong>{tok.symbol}</strong>
                          <span>{tok.name}</span>
                        </div>
                      </div>
                      <div className="trending-bottom">
                        <span className="trending-price">{formatUsd(tok.priceUsd)}</span>
                        {tok.change24h !== null && (
                          <span className={`mini-delta ${tok.change24h >= 0 ? 'up-text' : 'down-text'}`}>
                            {tok.change24h >= 0 ? '+' : ''}
                            {tok.change24h.toFixed(1)}%
                          </span>
                        )}
                      </div>
                      <div className="trending-liq">Liq: {formatCompactUsd(tok.liquidityUsd)}</div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section className="features-grid">
              <div className="feature-tile">
                <div className="feature-num">01</div>
                <h3>Plain-English Safety Score</h3>
                <p>
                  We inspect live Solana Mainnet mint &amp; freeze authorities alongside CoinGecko pool depth and honeypot signals — explained like a human, not a block explorer.
                </p>
              </div>
              <div className="feature-tile">
                <div className="feature-num">02</div>
                <h3>Real US Dollar Clarity</h3>
                <p>
                  Instantly see what any token amount or wallet balance is actually worth in US dollars using live CoinGecko pricing, with suspicious spam tokens separated out.
                </p>
              </div>
              <div className="feature-tile">
                <div className="feature-num">03</div>
                <h3>1-Tap Solana Pay QR</h3>
                <p>
                  Type a dollar amount like $15 for dinner and generate a standards-compliant Solana Pay QR code converted at live CoinGecko rates — ready to scan in Phantom or Solflare.
                </p>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <div>
            <strong>ClearSol</strong> · Plain-English Solana consumer companion.
          </div>
          <div className="footer-attribution">
            Data powered by{' '}
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
              CoinGecko API
            </a>{' '}
            · On-chain verification via Solana Mainnet RPC · Read-only, never asks for seed phrases.
          </div>
        </div>
      </footer>

      {settingsOpen && (
        <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>API &amp; Network Settings</h3>
              <button type="button" className="icon-btn" onClick={() => setSettingsOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <p className="modal-desc">
              ClearSol works out of the box with zero keys using CoinGecko Public / Onchain APIs and Solana Mainnet RPC. Optionally enter your own keys for higher rate limits (kept in browser memory only).
            </p>
            <label className="field">
              <span>CoinGecko Pro Analyst API Key (optional)</span>
              <input
                type="password"
                value={settings.coingeckoProKey}
                onChange={(e) => setSettings((s) => ({ ...s, coingeckoProKey: e.target.value }))}
                placeholder="CG-xxxxxxxxxxxxxxxx"
              />
            </label>
            <label className="field">
              <span>Custom Solana Mainnet RPC URL (optional)</span>
              <input
                type="url"
                value={settings.solanaRpcUrl}
                onChange={(e) => setSettings((s) => ({ ...s, solanaRpcUrl: e.target.value }))}
                placeholder="https://mainnet.helius-rpc.com/?api-key=..."
              />
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSettings({ coingeckoProKey: '', solanaRpcUrl: '' })}
              >
                Reset to defaults
              </button>
              <button type="button" className="btn-primary" onClick={() => setSettingsOpen(false)}>
                Save &amp; Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
