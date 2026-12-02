import { useState } from 'react';
import { Loader2, Scale, X } from 'lucide-react';
import { inspectSolanaAddress } from '../lib/inspect';
import { formatCompactUsd, formatUsd } from '../lib/safety';
import type { AppSettings, SolMarketData, TokenInspectionResult } from '../lib/types';

interface TokenComparePanelProps {
  primary: TokenInspectionResult;
  solMarket: SolMarketData | null;
  settings: AppSettings;
  onInspectOther: (mint: string) => void;
}

const COMPARE_PRESETS = [
  { label: 'BONK', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { label: 'JUP', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN' },
  { label: 'USDC', mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
  { label: 'WIF', mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm' },
  { label: 'RAY', mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R' },
];

export function TokenComparePanel({
  primary,
  solMarket,
  settings,
  onInspectOther,
}: TokenComparePanelProps) {
  const [secondary, setSecondary] = useState<TokenInspectionResult | null>(null);
  const [loadingMint, setLoadingMint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const presets = COMPARE_PRESETS.filter((p) => p.mint !== primary.address);

  const loadComparison = async (mint: string) => {
    setLoadingMint(mint);
    setError(null);
    try {
      const res = await inspectSolanaAddress(mint, solMarket, settings);
      if (res.kind !== 'token') {
        setError('Please pick a Solana token mint to compare.');
        return;
      }
      setSecondary(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load comparison token.');
    } finally {
      setLoadingMint(null);
    }
  };

  const takeaway = (() => {
    if (!secondary) return null;
    const a = primary;
    const b = secondary;
    const scoreDiff = a.safety.score - b.safety.score;
    const liqA = a.market.liquidityUsd ?? 0;
    const liqB = b.market.liquidityUsd ?? 0;

    if (scoreDiff >= 15) {
      return `${a.market.symbol} scores ${scoreDiff} points safer than ${b.market.symbol} with stronger on-chain or market signals.`;
    }
    if (scoreDiff <= -15) {
      return `${b.market.symbol} scores ${Math.abs(scoreDiff)} points safer than ${a.market.symbol} right now.`;
    }
    if (liqA > liqB * 1.5 && liqB > 0) {
      return `Similar safety profile, while ${a.market.symbol} currently offers ${(liqA / liqB).toFixed(1)}× deeper trading liquidity.`;
    }
    if (liqB > liqA * 1.5 && liqA > 0) {
      return `Similar safety profile, while ${b.market.symbol} currently offers ${(liqB / liqA).toFixed(1)}× deeper trading liquidity.`;
    }
    return `${a.market.symbol} and ${b.market.symbol} share a comparable safety profile and market depth on Solana.`;
  })();

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h3 className="panel-title">
            <Scale size={17} />
            Compare {primary.market.symbol} Side-by-Side
          </h3>
          <p className="panel-sub">
            Unsure between two Solana tokens? Compare safety permissions, real liquidity, and volume in plain English.
          </p>
        </div>
        {secondary && (
          <button
            type="button"
            className="btn-outline"
            onClick={() => setSecondary(null)}
          >
            <X size={14} /> Clear
          </button>
        )}
      </div>

      <div className="preset-pills">
        <span className="pills-label">Compare with:</span>
        {presets.map((p) => (
          <button
            key={p.mint}
            type="button"
            className={secondary?.address === p.mint ? 'pill-btn active' : 'pill-btn'}
            disabled={loadingMint !== null}
            onClick={() => void loadComparison(p.mint)}
          >
            {loadingMint === p.mint ? <Loader2 size={13} className="spin" /> : null}
            {p.label}
          </button>
        ))}
      </div>

      {error && <p className="inline-err">{error}</p>}

      {secondary && (
        <>
          <div className="compare-table-wrap">
            <table className="compare-table">
              <thead>
                <tr>
                  <th>What matters</th>
                  <th>{primary.market.symbol} (Current)</th>
                  <th>
                    <button
                      type="button"
                      className="table-link-btn"
                      onClick={() => onInspectOther(secondary.address)}
                    >
                      {secondary.market.symbol} →
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="tabular">
                <tr>
                  <td>Plain-English Safety Score</td>
                  <td>
                    <span className={`tone-pill tone-${primary.safety.verdict}`}>
                      {primary.safety.score}/100
                    </span>
                  </td>
                  <td>
                    <span className={`tone-pill tone-${secondary.safety.verdict}`}>
                      {secondary.safety.score}/100
                    </span>
                  </td>
                </tr>
                <tr>
                  <td>Live Price (24h)</td>
                  <td>
                    {formatUsd(primary.market.priceUsd)}
                    {primary.market.change24h !== null
                      ? ` (${primary.market.change24h >= 0 ? '+' : ''}${primary.market.change24h.toFixed(1)}%)`
                      : ''}
                  </td>
                  <td>
                    {formatUsd(secondary.market.priceUsd)}
                    {secondary.market.change24h !== null
                      ? ` (${secondary.market.change24h >= 0 ? '+' : ''}${secondary.market.change24h.toFixed(1)}%)`
                      : ''}
                  </td>
                </tr>
                <tr>
                  <td>Mint Authority</td>
                  <td>{primary.mint.mintAuthority === null ? 'Revoked' : primary.safety.isRegulatedStablecoin ? 'Regulated' : 'Active'}</td>
                  <td>{secondary.mint.mintAuthority === null ? 'Revoked' : secondary.safety.isRegulatedStablecoin ? 'Regulated' : 'Active'}</td>
                </tr>
                <tr>
                  <td>Freeze Authority</td>
                  <td>{primary.mint.freezeAuthority === null ? 'Revoked' : primary.safety.isRegulatedStablecoin ? 'Regulated' : 'Active'}</td>
                  <td>{secondary.mint.freezeAuthority === null ? 'Revoked' : secondary.safety.isRegulatedStablecoin ? 'Regulated' : 'Active'}</td>
                </tr>
                <tr>
                  <td>DEX Pool Liquidity</td>
                  <td>{formatCompactUsd(primary.market.liquidityUsd)}</td>
                  <td>{formatCompactUsd(secondary.market.liquidityUsd)}</td>
                </tr>
                <tr>
                  <td>24h Volume</td>
                  <td>{formatCompactUsd(primary.market.volume24hUsd)}</td>
                  <td>{formatCompactUsd(secondary.market.volume24hUsd)}</td>
                </tr>
                <tr>
                  <td>Holders</td>
                  <td>{primary.market.holdersCount?.toLocaleString() ?? '—'}</td>
                  <td>{secondary.market.holdersCount?.toLocaleString() ?? '—'}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {takeaway && <p className="compare-takeaway">{takeaway}</p>}
        </>
      )}
    </section>
  );
}
