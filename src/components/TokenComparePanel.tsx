import { useState } from 'react';
import { Loader2, Scale, X } from 'lucide-react';
import { COPY, type Lang } from '../lib/i18n';
import { inspectSolanaAddress } from '../lib/inspect';
import { formatCompactUsd, formatUsd } from '../lib/safety';
import type { AppSettings, SolMarketData, TokenInspectionResult } from '../lib/types';

interface TokenComparePanelProps {
  primary: TokenInspectionResult;
  solMarket: SolMarketData | null;
  settings: AppSettings;
  lang: Lang;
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
  lang,
  onInspectOther,
}: TokenComparePanelProps) {
  const t = COPY[lang];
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
        setError(lang === 'zh' ? '请选择一个代币进行对比。' : 'Please pick a Solana coin to compare.');
        return;
      }
      setSecondary(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load comparison coin.');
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

    if (lang === 'zh') {
      if (scoreDiff >= 15) {
        return `${a.market.symbol} 的综合安全分比 ${b.market.symbol} 高出 ${scoreDiff} 分，链上权限或市场深度更稳。`;
      }
      if (scoreDiff <= -15) {
        return `${b.market.symbol} 目前比 ${a.market.symbol} 高出 ${Math.abs(scoreDiff)} 分，整体更稳健。`;
      }
      if (liqA > liqB * 1.5 && liqB > 0) {
        return `两者安全等级相近，但 ${a.market.symbol} 的资金池深度是 ${b.market.symbol} 的 ${(liqA / liqB).toFixed(1)} 倍，大额买卖更丝滑。`;
      }
      if (liqB > liqA * 1.5 && liqA > 0) {
        return `两者安全等级相近，但 ${b.market.symbol} 的资金池深度是 ${a.market.symbol} 的 ${(liqB / liqA).toFixed(1)} 倍，大额买卖更丝滑。`;
      }
      return `${a.market.symbol} 与 ${b.market.symbol} 在安全权限与交易深度上表现接近。`;
    }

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

  const permLabel = (auth: string | null, stable: boolean) =>
    auth === null ? t.permNo : stable ? t.permReg : t.permYes;

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h3 className="panel-title">
            <Scale size={17} />
            {t.compareTitle(primary.market.symbol)}
          </h3>
          <p className="panel-sub">{t.compareSub}</p>
        </div>
        {secondary && (
          <button type="button" className="btn-outline" onClick={() => setSecondary(null)}>
            <X size={14} /> {t.clear}
          </button>
        )}
      </div>

      <div className="preset-pills">
        <span className="pills-label">{t.compareWith}</span>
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
                  <th>{t.cmpMetric}</th>
                  <th>
                    {primary.market.symbol} ({t.cmpCurrent})
                  </th>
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
                  <td>{t.cmpScore}</td>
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
                  <td>{t.cmpPrice}</td>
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
                  <td>{t.cmpPrint}</td>
                  <td>{permLabel(primary.mint.mintAuthority, primary.safety.isRegulatedStablecoin)}</td>
                  <td>{permLabel(secondary.mint.mintAuthority, secondary.safety.isRegulatedStablecoin)}</td>
                </tr>
                <tr>
                  <td>{t.cmpFreeze}</td>
                  <td>{permLabel(primary.mint.freezeAuthority, primary.safety.isRegulatedStablecoin)}</td>
                  <td>{permLabel(secondary.mint.freezeAuthority, secondary.safety.isRegulatedStablecoin)}</td>
                </tr>
                <tr>
                  <td>{t.cmpDepth}</td>
                  <td>{formatCompactUsd(primary.market.liquidityUsd)}</td>
                  <td>{formatCompactUsd(secondary.market.liquidityUsd)}</td>
                </tr>
                <tr>
                  <td>{t.cmpVol}</td>
                  <td>{formatCompactUsd(primary.market.volume24hUsd)}</td>
                  <td>{formatCompactUsd(secondary.market.volume24hUsd)}</td>
                </tr>
                <tr>
                  <td>{t.cmpHolders}</td>
                  <td>{primary.market.holdersCount?.toLocaleString() ?? t.notIndexed}</td>
                  <td>{secondary.market.holdersCount?.toLocaleString() ?? t.notIndexed}</td>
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
