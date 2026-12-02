import { useMemo, useState } from 'react';
import { ArrowLeftRight, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { estimateSwapImpact, formatTokenAmount, formatUsd } from '../lib/safety';

interface SwapRealityCheckProps {
  symbol: string;
  priceUsd: number | null;
  poolLiquidityUsd: number | null;
  solPriceUsd: number | null;
}

const QUICK_USD = [25, 100, 500, 2500];

export function SwapRealityCheck({
  symbol,
  priceUsd,
  poolLiquidityUsd,
  solPriceUsd,
}: SwapRealityCheckProps) {
  const [mode, setMode] = useState<'usd-to-token' | 'token-to-usd'>('usd-to-token');
  const [amountInput, setAmountInput] = useState('100');

  const numericInput = Number(amountInput);

  const effectiveUsd = useMemo(() => {
    if (!Number.isFinite(numericInput) || numericInput <= 0) return 0;
    if (mode === 'usd-to-token') return numericInput;
    return priceUsd ? numericInput * priceUsd : 0;
  }, [numericInput, mode, priceUsd]);

  const estimate = useMemo(
    () => estimateSwapImpact(effectiveUsd, priceUsd, poolLiquidityUsd, solPriceUsd, symbol),
    [effectiveUsd, priceUsd, poolLiquidityUsd, solPriceUsd, symbol],
  );

  const toggleMode = () => {
    if (mode === 'usd-to-token') {
      const defaultTokens = priceUsd && priceUsd < 0.01 ? '100000' : '100';
      setAmountInput(defaultTokens);
      setMode('token-to-usd');
    } else {
      setAmountInput('100');
      setMode('usd-to-token');
    }
  };

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h3 className="panel-title">Before You Swap — Dollar &amp; Slippage Check</h3>
          <p className="panel-sub">
            See what an amount is really worth and whether your order is too big for this token’s pool depth.
          </p>
        </div>
        <button type="button" className="btn-outline" onClick={toggleMode}>
          <ArrowLeftRight size={14} />
          {mode === 'usd-to-token' ? `Price in ${symbol}` : 'Price in USD'}
        </button>
      </div>

      {mode === 'usd-to-token' && (
        <div className="preset-pills">
          {QUICK_USD.map((amt) => (
            <button
              key={amt}
              type="button"
              className={amountInput === String(amt) ? 'pill-btn active' : 'pill-btn'}
              onClick={() => setAmountInput(String(amt))}
            >
              ${amt.toLocaleString()}
            </button>
          ))}
        </div>
      )}

      <div className="swap-grid">
        <label className="field">
          <span>{mode === 'usd-to-token' ? 'If you spend (USD)' : `Amount of ${symbol}`}</span>
          <input
            type="number"
            min="0"
            step="any"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            className="tabular"
          />
        </label>

        <div className="swap-result-box">
          <span className="swap-result-label">
            {mode === 'usd-to-token' ? `Estimated ${symbol} received` : 'Real US Dollar Value'}
          </span>
          <strong className="swap-result-primary tabular">
            {estimate
              ? mode === 'usd-to-token'
                ? `${formatTokenAmount(estimate.tokensReceived)} ${symbol}`
                : formatUsd(estimate.usdAmount)
              : '—'}
          </strong>
          {estimate?.solEquivalent !== null && estimate && (
            <span className="swap-result-sub tabular">
              ≈ {formatTokenAmount(estimate.solEquivalent)} SOL at live CoinGecko rate
            </span>
          )}
        </div>
      </div>

      {estimate && (
        <div className={`impact-strip impact-${estimate.severity}`}>
          <div className="impact-head">
            {estimate.severity === 'low' ? (
              <CheckCircle2 size={17} />
            ) : estimate.severity === 'unknown' ? (
              <Info size={17} />
            ) : (
              <AlertTriangle size={17} />
            )}
            <strong>
              {estimate.estimatedImpactPct !== null
                ? `Estimated Pool Price Impact: ${estimate.estimatedImpactPct < 0.01 ? '<0.01' : estimate.estimatedImpactPct.toFixed(2)}%`
                : 'Pool Impact Unavailable'}
            </strong>
          </div>
          <p>{estimate.guidance}</p>
        </div>
      )}
    </section>
  );
}
