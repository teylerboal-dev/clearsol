import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
} from 'lucide-react';
import type { SolMarketData, TokenInspectionResult } from '../lib/types';
import {
  formatCompactUsd,
  formatTokenAmount,
  formatUsd,
  shortenAddress,
} from '../lib/safety';
import { SolanaPayCard } from './SolanaPayCard';

interface TokenReportViewProps {
  report: TokenInspectionResult;
  solMarket: SolMarketData | null;
  connectedWallet: string | null;
}

export function TokenReportView({ report, solMarket, connectedWallet }: TokenReportViewProps) {
  const { mint, market, safety } = report;
  const [calcDirection, setCalcDirection] = useState<'token-to-usd' | 'usd-to-token'>('token-to-usd');
  const [calcInput, setCalcInput] = useState(market.priceUsd && market.priceUsd < 0.01 ? '100000' : '100');
  const [copiedMint, setCopiedMint] = useState(false);

  const calcResult = useMemo(() => {
    const val = Number(calcInput);
    if (!Number.isFinite(val) || val < 0 || !market.priceUsd || market.priceUsd <= 0) {
      return null;
    }
    if (calcDirection === 'token-to-usd') {
      const usd = val * market.priceUsd;
      const sol = solMarket?.priceUsd ? usd / solMarket.priceUsd : null;
      return { primary: formatUsd(usd), secondary: sol !== null ? `≈ ${formatTokenAmount(sol)} SOL` : null };
    }
    const tokens = val / market.priceUsd;
    const sol = solMarket?.priceUsd ? val / solMarket.priceUsd : null;
    return {
      primary: `${formatTokenAmount(tokens)} ${market.symbol}`,
      secondary: sol !== null ? `≈ ${formatTokenAmount(sol)} SOL` : null,
    };
  }, [calcInput, calcDirection, market.priceUsd, market.symbol, solMarket]);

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

  return (
    <div className="report-stack">
      {/* Traffic-Light Verdict Card */}
      <section className={`card verdict-card verdict-${safety.verdict}`}>
        <div className="verdict-top">
          <div className="token-identity">
            {market.imageUrl ? (
              <img className="token-avatar" src={market.imageUrl} alt={market.symbol} width={48} height={48} />
            ) : (
              <div className="token-avatar fallback-avatar">{market.symbol.slice(0, 2).toUpperCase()}</div>
            )}
            <div>
              <div className="token-name-row">
                <h2>{market.name}</h2>
                <span className="symbol-pill">{market.symbol.toUpperCase()}</span>
                <span className="kind-pill">Solana Token</span>
              </div>
              <div className="address-row">
                <code>{shortenAddress(mint.address, 6)}</code>
                <button type="button" className="icon-btn" onClick={copyAddress} title="Copy token address">
                  {copiedMint ? <Check size={14} /> : <Copy size={14} />}
                </button>
                <a
                  className="text-link"
                  href={`https://solscan.io/token/${mint.address}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Solscan <ExternalLink size={12} />
                </a>
                {market.coingeckoCoinId && (
                  <a
                    className="text-link"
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

          <div className="price-callout">
            <div className="price-main">{formatUsd(market.priceUsd)}</div>
            {market.change24h !== null && (
              <span className={`delta-badge ${market.change24h >= 0 ? 'up' : 'down'}`}>
                {market.change24h >= 0 ? '+' : ''}
                {market.change24h.toFixed(2)}% (24h)
              </span>
            )}
          </div>
        </div>

        <div className={`verdict-banner banner-${safety.verdict}`}>
          <div className="verdict-banner-left">
            <VerdictIcon size={28} />
            <div>
              <div className="verdict-headline">{safety.headline}</div>
              <p className="verdict-summary">{safety.summary}</p>
            </div>
          </div>
          <div className="score-ring">
            <span className="score-number">{safety.score}</span>
            <span className="score-label">/ 100</span>
          </div>
        </div>

        <div className="metrics-strip">
          <div className="metric-cell">
            <span>Pool Liquidity</span>
            <strong>{formatCompactUsd(market.liquidityUsd)}</strong>
          </div>
          <div className="metric-cell">
            <span>24h Volume</span>
            <strong>{formatCompactUsd(market.volume24hUsd)}</strong>
          </div>
          <div className="metric-cell">
            <span>Market Cap / FDV</span>
            <strong>{formatCompactUsd(market.marketCapUsd ?? market.fdvUsd)}</strong>
          </div>
          <div className="metric-cell">
            <span>Holders</span>
            <strong>{market.holdersCount ? market.holdersCount.toLocaleString() : '—'}</strong>
          </div>
        </div>
      </section>

      {/* Plain-English 5-Point Safety Checklist */}
      <section className="card">
        <h3 className="card-title">Plain-English Safety Checklist</h3>
        <p className="card-subtitle">
          Every answer below combines live Solana Mainnet contract inspection with real-time CoinGecko Onchain DEX data.
        </p>

        <div className="checks-list">
          {safety.checks.map((check) => (
            <div key={check.id} className="check-item">
              <div className={`check-icon status-${check.status}`}>
                {check.status === 'pass' ? (
                  <CheckCircle2 size={20} />
                ) : check.status === 'warn' ? (
                  <AlertTriangle size={20} />
                ) : (
                  <ShieldAlert size={20} />
                )}
              </div>
              <div className="check-body">
                <div className="check-top-row">
                  <span className="check-question">{check.question}</span>
                  <span className={`check-badge status-${check.status}`}>{check.badge}</span>
                </div>
                <p className="check-explanation">{check.explanation}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Real-Dollar Value Calculator */}
      <section className="card calc-card">
        <div className="card-header-row">
          <div>
            <h3 className="card-title">Real-Dollar Value Calculator</h3>
            <p className="card-subtitle">
              Before you accept or swap {market.symbol}, see what an amount is actually worth in US dollars.
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              setCalcDirection((d) => (d === 'token-to-usd' ? 'usd-to-token' : 'token-to-usd'))
            }
          >
            <ArrowLeftRight size={15} />
            Switch direction
          </button>
        </div>

        <div className="calc-row">
          <label className="field calc-input-field">
            <span>{calcDirection === 'token-to-usd' ? `Amount of ${market.symbol}` : 'Amount in US Dollars ($)'}</span>
            <input
              type="number"
              min="0"
              step="any"
              value={calcInput}
              onChange={(e) => setCalcInput(e.target.value)}
            />
          </label>
          <div className="calc-equals">=</div>
          <div className="calc-output">
            <span className="calc-output-label">Live value (CoinGecko)</span>
            <strong>{calcResult ? calcResult.primary : 'No live price'}</strong>
            {calcResult?.secondary && <span className="calc-sub">{calcResult.secondary}</span>}
          </div>
        </div>
      </section>

      {/* Solana Pay Request Card for this SPL Token */}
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
