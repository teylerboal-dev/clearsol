import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { fetchPoolOhlcv } from '../lib/coingecko';
import { COPY, type Lang } from '../lib/i18n';
import { computePriceReality, formatUsd } from '../lib/safety';
import type { AppSettings, ChartTimeframe, OhlcvPoint } from '../lib/types';

interface PriceHistoryChartProps {
  poolAddress: string | null;
  coingeckoCoinId?: string | null;
  poolName: string | null;
  poolDex: string | null;
  symbol: string;
  settings: AppSettings;
  lang: Lang;
}

const TIMEFRAMES: Array<{ id: ChartTimeframe; label: string }> = [
  { id: '24h', label: '24H' },
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
];

function formatAxisDate(unixSeconds: number, tf: ChartTimeframe, lang: Lang): string {
  const d = new Date(unixSeconds * 1000);
  const locale = lang === 'zh' ? 'zh-CN' : 'en-US';
  if (tf === '24h') {
    return d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  }
  return d.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
}

export function PriceHistoryChart({
  poolAddress,
  coingeckoCoinId,
  poolName,
  poolDex,
  symbol,
  settings,
  lang,
}: PriceHistoryChartProps) {
  const t = COPY[lang];
  const [timeframe, setTimeframe] = useState<ChartTimeframe>('7d');
  const [points, setPoints] = useState<OhlcvPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!poolAddress && !coingeckoCoinId) {
      setPoints([]);
      return;
    }
    let active = true;
    setLoading(true);
    setHoverIdx(null);
    fetchPoolOhlcv(poolAddress ?? '', timeframe, settings, coingeckoCoinId)
      .then((rows) => {
        if (active) setPoints(rows);
      })
      .catch(() => {
        if (active) setPoints([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [poolAddress, coingeckoCoinId, timeframe, settings]);

  const reality = useMemo(
    () => computePriceReality(points, timeframe, symbol, lang),
    [points, timeframe, symbol, lang],
  );

  const chartGeom = useMemo(() => {
    if (points.length < 2) return null;
    const W = 760;
    const H = 200;
    const padTop = 16;
    const padBottom = 20;
    const closes = points.map((p) => p.close);
    const min = Math.min(...closes);
    const max = Math.max(...closes);
    const range = max - min || min * 0.02 || 1;

    const coords = points.map((p, i) => {
      const x = (i / (points.length - 1)) * W;
      const y = padTop + (1 - (p.close - min) / range) * (H - padTop - padBottom);
      return { x, y, point: p };
    });

    const linePath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
      .join(' ');
    const areaPath = `${linePath} L${W},${H} L0,${H} Z`;
    const isUp = points[points.length - 1].close >= points[0].close;

    return { W, H, coords, linePath, areaPath, isUp, min, max };
  }, [points]);

  if (!poolAddress && !coingeckoCoinId) return null;

  const activePoint = hoverIdx !== null ? points[hoverIdx] : points[points.length - 1] ?? null;

  const volText =
    reality?.volatilityLabel === 'Calm'
      ? t.volCalm
      : reality?.volatilityLabel === 'Moderate Swings'
        ? t.volModerate
        : t.volHigh;

  return (
    <section className="panel chart-panel">
      <div className="panel-head">
        <div>
          <h3 className="panel-title">{t.chartTitle}</h3>
          <p className="panel-sub">
            {poolName ? `${poolName}${poolDex ? ` · ${poolDex}` : ''} · ` : ''}
            {t.chartSub}
          </p>
        </div>
        <div className="segmented" role="tablist" aria-label="Chart timeframe">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.id}
              type="button"
              role="tab"
              aria-selected={timeframe === tf.id}
              className={timeframe === tf.id ? 'seg-btn active' : 'seg-btn'}
              onClick={() => setTimeframe(tf.id)}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="chart-skeleton">
          <Loader2 size={20} className="spin" />
          <span>{t.chartLoading}</span>
        </div>
      ) : chartGeom ? (
        <>
          <div className="chart-readout">
            <span className="chart-readout-price tabular">
              {activePoint ? formatUsd(activePoint.close) : '—'}
            </span>
            <span className="chart-readout-time">
              {activePoint ? formatAxisDate(activePoint.timestamp, timeframe, lang) : ''}
              {hoverIdx === null ? ` (${t.chartLatest})` : ''}
            </span>
            {reality && (
              <span className={`tone-pill ${reality.returnPct >= 0 ? 'tone-safe' : 'tone-danger'}`}>
                {reality.returnPct >= 0 ? '+' : ''}
                {reality.returnPct.toFixed(2)}% ({timeframe.toUpperCase()})
              </span>
            )}
          </div>

          <div
            className="chart-canvas-wrap"
            onMouseLeave={() => setHoverIdx(null)}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              const idx = Math.round(ratio * (points.length - 1));
              setHoverIdx(idx);
            }}
          >
            <svg
              viewBox={`0 0 ${chartGeom.W} ${chartGeom.H}`}
              className="price-svg"
              preserveAspectRatio="none"
              role="img"
              aria-label={`${symbol} ${timeframe} price chart`}
            >
              <defs>
                <linearGradient id="chartFillUp" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0f5132" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#0f5132" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="chartFillDown" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#b91c1c" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#b91c1c" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <path
                d={chartGeom.areaPath}
                fill={chartGeom.isUp ? 'url(#chartFillUp)' : 'url(#chartFillDown)'}
              />
              <path
                d={chartGeom.linePath}
                fill="none"
                stroke={chartGeom.isUp ? '#0f5132' : '#b91c1c'}
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {hoverIdx !== null && chartGeom.coords[hoverIdx] && (
                <>
                  <line
                    x1={chartGeom.coords[hoverIdx].x}
                    y1={0}
                    x2={chartGeom.coords[hoverIdx].x}
                    y2={chartGeom.H}
                    stroke="#8c857b"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <circle
                    cx={chartGeom.coords[hoverIdx].x}
                    cy={chartGeom.coords[hoverIdx].y}
                    r="4.5"
                    fill="#ffffff"
                    stroke={chartGeom.isUp ? '#0f5132' : '#b91c1c'}
                    strokeWidth="2.5"
                  />
                </>
              )}
            </svg>
            <div className="chart-axis-labels tabular">
              <span>{formatAxisDate(points[0].timestamp, timeframe, lang)}</span>
              <span>
                {t.chartRange}: {formatUsd(chartGeom.min)} – {formatUsd(chartGeom.max)}
              </span>
              <span>{formatAxisDate(points[points.length - 1].timestamp, timeframe, lang)}</span>
            </div>
          </div>

          {reality && (
            <div className="reality-strip">
              <div className="reality-stat">
                <span>{t.chart100Label(timeframe.toUpperCase())}</span>
                <strong className="tabular">{formatUsd(reality.valueOf100Usd)}</strong>
              </div>
              <div className="reality-stat">
                <span>{t.chartVolLabel}</span>
                <strong>{volText}</strong>
              </div>
              <p className="reality-copy">{reality.plainSummary}</p>
            </div>
          )}
        </>
      ) : (
        <p className="muted-note">{t.chartEmpty}</p>
      )}
    </section>
  );
}
