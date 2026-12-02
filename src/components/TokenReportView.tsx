import { useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
} from 'lucide-react';
import type { AppSettings, SolMarketData, TokenInspectionResult } from '../lib/types';
import {
  buildPlainEnglishReceipt,
  formatCompactUsd,
  formatUsd,
  shortenAddress,
} from '../lib/safety';
import { PriceHistoryChart } from './PriceHistoryChart';
import { SwapRealityCheck } from './SwapRealityCheck';
import { TokenComparePanel } from './TokenComparePanel';
import { SolanaPayCard } from './SolanaPayCard';

interface TokenReportViewProps {
  report: TokenInspectionResult;
  solMarket: SolMarketData | null;
  connectedWallet: string | null;
  settings: AppSettings;
  isSaved: boolean;
  onToggleSave: () => void;
  onInspectAddress: (address: string) => void;
}

export function TokenReportView({
  report,
  solMarket,
  connectedWallet,
  settings,
  isSaved,
  onToggleSave,
  onInspectAddress,
}: TokenReportViewProps) {
  const { mint, market, safety } = report;
  const [copiedMint, setCopiedMint] = useState(false);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  const VerdictIcon =
    safety.verdict === 'safe'
      ? ShieldCheck
      : safety.verdict === 'caution'
        ? ShieldQuestion
        : ShieldAlert;

  const copyAddress = async () => {
    await navigator.clipboard.writeText(mint.address);
    setCopiedMint(true);
    setTimeout(() => setCopiedMint(false), 1600);
  };

  const copyReceipt = async () => {
    await navigator.clipboard.writeText(buildPlainEnglishReceipt(report));
    setCopiedReceipt(true);
    setTimeout(() => setCopiedReceipt(false), 2000);
  };

  return (
    <div className="report-stack">
      {/* Editorial Verdict Panel */}
      <section className="panel verdict-panel">
        <div className="verdict-top">
          <div className="token-identity">
            {market.imageUrl ? (
              <img
                className="token-avatar"
                src={market.imageUrl}
                alt={market.symbol}
                width={52}
                height={52}
              />
            ) : (
              <div className="token-avatar fallback-avatar">{market.symbol.slice(0, 2)}</div>
            )}
            <div>
              <div className="token-name-row">
                <h2 className="display-title">{market.name}</h2>
                <span className="symbol-tag">{market.symbol}</span>
              </div>
              <div className="address-row">
                <code className="mono">{shortenAddress(mint.address, 6)}</code>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={copyAddress}
                  title="Copy mint address"
                  aria-label="Copy mint address"
                >
                  {copiedMint ? <Check size={14} /> : <Copy size={14} />}
                </button>
                <a
                  className="inline-link"
                  href={`https://solscan.io/token/${mint.address}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Solscan <ExternalLink size={12} />
                </a>
                {market.coingeckoCoinId && (
                  <a
                    className="inline-link"
                    href={`https://www.coingecko.com/en/coins/${market.coingeckoCoinId}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    CoinGecko <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="verdict-right-col">
            <div className="price-callout">
              <div className="price-main tabular">{formatUsd(market.priceUsd)}</div>
              {market.change24h !== null && (
                <span className={`tone-pill ${market.change24h >= 0 ? 'tone-safe' : 'tone-danger'}`}>
                  {market.change24h >= 0 ? '+' : ''}
                  {market.change24h.toFixed(2)}% (24h)
                </span>
              )}
            </div>
            <div className="action-row">
              <button type="button" className="btn-outline" onClick={onToggleSave}>
                {isSaved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                <span>{isSaved ? 'Watchlisted' : 'Watchlist'}</span>
              </button>
              <button type="button" className="btn-outline" onClick={copyReceipt}>
                {copiedReceipt ? <Check size={15} /> : <Share2 size={15} />}
                <span>{copiedReceipt ? 'Summary Copied' : 'Copy Summary'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className={`verdict-band band-${safety.verdict}`}>
          <div className="verdict-band-main">
            <VerdictIcon size={26} />
            <div>
              <div className="verdict-headline">{safety.headline}</div>
              <p className="verdict-summary">{safety.summary}</p>
            </div>
          </div>
          <div className="score-block tabular">
            <span className="score-big">{safety.score}</span>
            <span className="score-denom">/100</span>
          </div>
        </div>

        <dl className="stats-bar tabular">
          <div className="stat-item">
            <dt>DEX Liquidity</dt>
            <dd>{formatCompactUsd(market.liquidityUsd)}</dd>
          </div>
          <div className="stat-item">
            <dt>24h Volume</dt>
            <dd>{formatCompactUsd(market.volume24hUsd)}</dd>
          </div>
          <div className="stat-item">
            <dt>Market Cap / FDV</dt>
            <dd>{formatCompactUsd(market.marketCapUsd ?? market.fdvUsd)}</dd>
          </div>
          <div className="stat-item">
            <dt>Holders</dt>
            <dd>{market.holdersCount ? market.holdersCount.toLocaleString() : '—'}</dd>
          </div>
        </dl>
      </section>

      {/* Live Interactive Price Chart + $100 Reality Check */}
      <PriceHistoryChart
        poolAddress={market.topPoolAddress}
        coingeckoCoinId={market.coingeckoCoinId}
        poolName={market.topPoolName}
        poolDex={market.topPoolDex}
        symbol={market.symbol}
        settings={settings}
      />

      {/* Plain-English 5-Point Safety Checklist */}
      <section className="panel">
        <div className="panel-head">
          <div>
            <h3 className="panel-title">Plain-English Safety Checklist</h3>
            <p className="panel-sub">
              Every answer verifies Solana Mainnet contract permissions alongside CoinGecko Onchain pool depth.
            </p>
          </div>
        </div>

        <div className="check-rows">
          {safety.checks.map((check) => (
            <div key={check.id} className="check-row">
              <div className={`check-icon status-${check.status}`}>
                {check.status === 'pass' ? (
                  <CheckCircle2 size={19} />
                ) : check.status === 'warn' ? (
                  <AlertTriangle size={19} />
                ) : (
                  <ShieldAlert size={19} />
                )}
              </div>
              <div className="check-content">
                <div className="check-top">
                  <span className="check-q">{check.question}</span>
                  <span className={`tone-pill tone-${check.status === 'pass' ? 'safe' : check.status === 'warn' ? 'caution' : 'danger'}`}>
                    {check.badge}
                  </span>
                </div>
                <p className="check-desc">{check.explanation}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Before You Swap Reality Check */}
      <SwapRealityCheck
        symbol={market.symbol}
        priceUsd={market.priceUsd}
        poolLiquidityUsd={market.topPoolLiquidityUsd ?? market.liquidityUsd}
        solPriceUsd={solMarket?.priceUsd ?? null}
      />

      {/* Side-by-Side Token Comparison */}
      <TokenComparePanel
        primary={report}
        solMarket={solMarket}
        settings={settings}
        onInspectOther={onInspectAddress}
      />

      {/* Solana Pay Request Card for this Token */}
      <SolanaPayCard
        defaultRecipient={connectedWallet ?? ''}
        tokenSymbol={market.symbol}
        tokenPriceUsd={market.priceUsd}
        splTokenMint={mint.address}
        title={`Request ${market.symbol} via Solana Pay`}
      />
    </div>
  );
}
