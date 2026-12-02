import { useMemo, useState } from 'react';
import { ArrowLeftRight, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { COPY, type Lang } from '../lib/i18n';
import { estimateSwapImpact, formatTokenAmount, formatUsd } from '../lib/safety';

interface SwapRealityCheckProps {
  symbol: string;
  priceUsd: number | null;
  poolLiquidityUsd: number | null;
  solPriceUsd: number | null;
  lang: Lang;
}

const QUICK_USD = [25, 100, 500, 2500];

export function SwapRealityCheck({
  symbol,
  priceUsd,
  poolLiquidityUsd,
  solPriceUsd,
  lang,
}: SwapRealityCheckProps) {
  const t = COPY[lang];
  const [mode, setMode] = useState<'usd-to-token' | 'token-to-usd'>('usd-to-token');
  const [amountInput, setAmountInput] = useState('100');

  const numericInput = Number(amountInput);

  const effectiveUsd = useMemo(() => {
    if (!Number.isFinite(numericInput) || numericInput <= 0) return 0;
    if (mode === 'usd-to-token') return numericInput;
    return priceUsd ? numericInput * priceUsd : 0;
  }, [numericInput, mode, priceUsd]);

  const estimate = useMemo(
    () => estimateSwapImpact(effectiveUsd, priceUsd, poolLiquidityUsd, solPriceUsd, symbol, lang),
    [effectiveUsd, priceUsd, poolLiquidityUsd, solPriceUsd, symbol, lang],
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
          <h3 className="panel-title">{t.swapTitle}</h3>
          <p className="panel-sub">{t.swapSub}</p>
        </div>
        <button type="button" className="btn-outline" onClick={toggleMode}>
          <ArrowLeftRight size={14} />
          {mode === 'usd-to-token' ? t.swapToToken(symbol) : t.swapToUsd}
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
          <span>{mode === 'usd-to-token' ? t.swapSpendUsd : t.swapHaveToken(symbol)}</span>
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
            {mode === 'usd-to-token' ? t.swapEstReceive(symbol) : t.swapRealUsd}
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
              ≈ {formatTokenAmount(estimate.solEquivalent)} SOL · {t.swapSolRate}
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
                ? t.swapImpactLabel(
                    estimate.estimatedImpactPct < 0.01
                      ? '<0.01'
                      : estimate.estimatedImpactPct.toFixed(2),
                  )
                : t.swapImpactUnknown}
            </strong>
          </div>
          <p>{estimate.guidance}</p>
        </div>
      )}
    </section>
  );
}
