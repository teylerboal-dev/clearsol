import type {
  ChartTimeframe,
  CoinGeckoTokenData,
  OhlcvPoint,
  OnchainMintInfo,
  PriceRealityStats,
  SafetyCheck,
  SwapImpactEstimate,
  TokenInspectionResult,
  TokenSafetyReport,
  VerdictLevel,
} from './types';

export const REGULATED_STABLECOINS: Record<string, string> = {
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: 'USD Coin (Circle)',
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: 'Tether USD (Tether)',
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo': 'PayPal USD (Paxos)',
};

export function evaluateTokenSafety(
  mint: OnchainMintInfo,
  market: CoinGeckoTokenData,
): TokenSafetyReport {
  const isRegulatedStablecoin = mint.address in REGULATED_STABLECOINS;
  const checks: SafetyCheck[] = [];
  let score = 100;

  if (mint.mintAuthority === null) {
    checks.push({
      id: 'mint-authority',
      question: 'Can anyone print unlimited tokens?',
      status: 'pass',
      badge: 'Supply Locked',
      explanation:
        'Verified directly on Solana Mainnet: the mint authority is permanently revoked, so nobody can inflate the token supply.',
    });
  } else if (isRegulatedStablecoin) {
    checks.push({
      id: 'mint-authority',
      question: 'Can anyone print unlimited tokens?',
      status: 'pass',
      badge: 'Regulated Issuer',
      explanation: `${REGULATED_STABLECOINS[mint.address]} retains mint control to issue and redeem 1:1 USD-backed reserves — standard for regulated stablecoins.`,
    });
  } else {
    score -= 30;
    checks.push({
      id: 'mint-authority',
      question: 'Can anyone print unlimited tokens?',
      status: 'fail',
      badge: 'Mint Active',
      explanation:
        'The creator still holds the Solana mint key and can create unlimited new tokens at any moment, diluting existing holders.',
    });
  }

  if (mint.freezeAuthority === null) {
    checks.push({
      id: 'freeze-authority',
      question: 'Can anyone freeze your wallet?',
      status: 'pass',
      badge: 'Unfreezable',
      explanation:
        'Verified on Solana Mainnet: freeze authority is disabled, so no third party can lock this token inside your wallet.',
    });
  } else if (isRegulatedStablecoin) {
    checks.push({
      id: 'freeze-authority',
      question: 'Can anyone freeze your wallet?',
      status: 'warn',
      badge: 'Compliance Control',
      explanation: `${REGULATED_STABLECOINS[mint.address]} keeps freeze authority to comply with legal/sanctions orders — normal for major USD stablecoins.`,
    });
    score -= 5;
  } else {
    score -= 25;
    checks.push({
      id: 'freeze-authority',
      question: 'Can anyone freeze your wallet?',
      status: 'fail',
      badge: 'Freeze Active',
      explanation:
        'The token creator can freeze individual wallets on Solana Mainnet, which could stop you from transferring or selling.',
    });
  }

  const liq = market.liquidityUsd ?? 0;
  if (liq >= 250_000) {
    checks.push({
      id: 'liquidity',
      question: 'Can you easily sell back into SOL or USD?',
      status: 'pass',
      badge: `${formatCompactUsd(liq)} Depth`,
      explanation: `Deep trading liquidity across Solana DEX pools${market.topPoolDex ? ` (led by ${market.topPoolDex})` : ''}, so everyday trades execute with minimal slippage.`,
    });
  } else if (liq >= 25_000) {
    score -= 15;
    checks.push({
      id: 'liquidity',
      question: 'Can you easily sell back into SOL or USD?',
      status: 'warn',
      badge: `${formatCompactUsd(liq)} Modest`,
      explanation:
        'Moderate pool depth. Small trades work smoothly, but larger swaps can noticeably move the price.',
    });
  } else {
    score -= 35;
    checks.push({
      id: 'liquidity',
      question: 'Can you easily sell back into SOL or USD?',
      status: 'fail',
      badge: liq > 0 ? `${formatCompactUsd(liq)} Thin` : 'No Active Pool',
      explanation:
        'Very thin or missing DEX liquidity on CoinGecko Onchain. Selling back into SOL or USDC may fail or suffer heavy price loss.',
    });
  }

  const vol = market.volume24hUsd ?? 0;
  const buys = market.txns24hBuys ?? 0;
  const sells = market.txns24hSells ?? 0;
  if (market.isHoneypot) {
    score = Math.min(score, 15);
    checks.push({
      id: 'activity',
      question: 'Are real people buying and selling?',
      status: 'fail',
      badge: 'Honeypot Flagged',
      explanation:
        'CoinGecko Onchain flags honeypot behavior — buyers may be blocked from selling. Avoid interacting with this contract.',
    });
  } else if (vol >= 50_000) {
    const txnNote =
      buys + sells > 0
        ? ` (${buys.toLocaleString()} buys, ${sells.toLocaleString()} sells on top pool)`
        : '';
    checks.push({
      id: 'activity',
      question: 'Are real people buying and selling?',
      status: 'pass',
      badge: `${formatCompactUsd(vol)} / 24h`,
      explanation: `Healthy two-way trading over the past 24 hours${txnNote}, indicating real market demand.`,
    });
  } else if (vol >= 5_000) {
    score -= 10;
    checks.push({
      id: 'activity',
      question: 'Are real people buying and selling?',
      status: 'warn',
      badge: `${formatCompactUsd(vol)} / 24h`,
      explanation:
        'Light trading activity over the last day. Double-check the mint address from an official source before committing meaningful money.',
    });
  } else {
    score -= 20;
    checks.push({
      id: 'activity',
      question: 'Are real people buying and selling?',
      status: 'fail',
      badge: vol > 0 ? `${formatCompactUsd(vol)} Quiet` : 'Dormant',
      explanation:
        'Almost no trading volume recorded over the past 24 hours — this token may be inactive, newly launched, or abandoned.',
    });
  }

  if (market.coingeckoCoinId || market.gtVerified) {
    checks.push({
      id: 'coingecko-verified',
      question: 'Is it recognized by CoinGecko?',
      status: 'pass',
      badge: market.coingeckoCoinId ? 'CoinGecko Listed' : 'Verified Info',
      explanation:
        market.gtScore !== null
          ? `Tracked in CoinGecko's catalog with an on-chain trust score of ${Math.round(market.gtScore)}/100.`
          : "Recognized in CoinGecko's verified Solana token catalog.",
    });
  } else {
    score -= 12;
    checks.push({
      id: 'coingecko-verified',
      question: 'Is it recognized by CoinGecko?',
      status: 'warn',
      badge: 'Unlisted Long-Tail',
      explanation:
        'Not yet listed in CoinGecko’s main catalog. New long-tail Solana tokens often start unlisted, so verify the mint address independently.',
    });
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  let verdict: VerdictLevel;
  let headline: string;
  let summary: string;

  if (market.isHoneypot || score < 45) {
    verdict = 'danger';
    headline = 'High Risk — Pause Before Touching';
    summary =
      'Multiple safety red flags detected across Solana Mainnet permissions and CoinGecko DEX data. Do not send funds unless you independently verified this contract.';
  } else if (score < 75) {
    verdict = 'caution';
    headline = 'Proceed with Caution';
    summary =
      'Some checks pass, but gaps remain in pool liquidity, volume, or contract permissions. Only risk money you can comfortably afford to lose.';
  } else {
    verdict = 'safe';
    headline = isRegulatedStablecoin
      ? 'Established Regulated Stablecoin'
      : 'Well-Established Solana Token';
    summary = isRegulatedStablecoin
      ? 'Widely traded USD stablecoin with deep Solana liquidity and verified CoinGecko market data.'
      : 'Deep market liquidity, healthy two-way volume, and locked on-chain permissions verified directly on Solana Mainnet.';
  }

  return { score, verdict, headline, summary, checks, isRegulatedStablecoin };
}

export function computePriceReality(
  points: OhlcvPoint[],
  timeframe: ChartTimeframe,
  symbol: string,
): PriceRealityStats | null {
  if (points.length < 2) return null;
  const startPrice = points[0].open > 0 ? points[0].open : points[0].close;
  const endPrice = points[points.length - 1].close;
  if (!Number.isFinite(startPrice) || startPrice <= 0 || !Number.isFinite(endPrice)) return null;

  let highPrice = points[0].high;
  let lowPrice = points[0].low;
  for (const p of points) {
    if (p.high > highPrice) highPrice = p.high;
    if (p.low < lowPrice && p.low > 0) lowPrice = p.low;
  }

  const returnPct = ((endPrice - startPrice) / startPrice) * 100;
  const valueOf100Usd = 100 * (endPrice / startPrice);
  const swingPct = lowPrice > 0 ? ((highPrice - lowPrice) / lowPrice) * 100 : 0;

  let volatilityLabel: PriceRealityStats['volatilityLabel'];
  if (swingPct < 3) {
    volatilityLabel = 'Calm';
  } else if (swingPct < 18) {
    volatilityLabel = 'Moderate Swings';
  } else {
    volatilityLabel = 'High Volatility';
  }

  const periodWord =
    timeframe === '24h' ? '24 hours ago' : timeframe === '7d' ? '7 days ago' : '30 days ago';
  const directionWord = returnPct >= 0 ? 'up' : 'down';
  const plainSummary = `If you put $100 into ${symbol} ${periodWord}, it would be worth ${formatUsd(valueOf100Usd)} today (${directionWord} ${Math.abs(returnPct).toFixed(1)}%). Price swung ${swingPct.toFixed(1)}% between its low and high.`;

  return {
    startPrice,
    endPrice,
    returnPct,
    valueOf100Usd,
    highPrice,
    lowPrice,
    swingPct,
    volatilityLabel,
    plainSummary,
  };
}

export function estimateSwapImpact(
  usdAmount: number,
  tokenPriceUsd: number | null,
  poolLiquidityUsd: number | null,
  solPriceUsd: number | null,
  symbol: string,
): SwapImpactEstimate | null {
  if (!Number.isFinite(usdAmount) || usdAmount <= 0 || !tokenPriceUsd || tokenPriceUsd <= 0) {
    return null;
  }
  const tokensReceived = usdAmount / tokenPriceUsd;
  const solEquivalent = solPriceUsd && solPriceUsd > 0 ? usdAmount / solPriceUsd : null;

  if (!poolLiquidityUsd || poolLiquidityUsd <= 0) {
    return {
      usdAmount,
      tokensReceived,
      solEquivalent,
      estimatedImpactPct: null,
      severity: 'unknown',
      guidance: `No active pool depth found to estimate slippage for ${symbol}. Check liquidity carefully before swapping.`,
    };
  }

  // Constant-product AMM single-sided reserve approximation: half the pool is quote side
  const quoteReserve = poolLiquidityUsd / 2;
  const estimatedImpactPct = (usdAmount / (quoteReserve + usdAmount)) * 100;

  if (estimatedImpactPct < 0.5) {
    return {
      usdAmount,
      tokensReceived,
      solEquivalent,
      estimatedImpactPct,
      severity: 'low',
      guidance: `Smooth trade size. A ${formatUsd(usdAmount)} swap is tiny relative to the ${formatCompactUsd(poolLiquidityUsd)} top pool.`,
    };
  }
  if (estimatedImpactPct < 2.5) {
    return {
      usdAmount,
      tokensReceived,
      solEquivalent,
      estimatedImpactPct,
      severity: 'medium',
      guidance: `Noticeable price impact (~${estimatedImpactPct.toFixed(2)}%). Consider splitting into smaller swaps or setting a tight slippage cap.`,
    };
  }
  return {
    usdAmount,
    tokensReceived,
    solEquivalent,
    estimatedImpactPct,
    severity: 'high',
    guidance: `High price impact (~${estimatedImpactPct.toFixed(1)}%). A ${formatUsd(usdAmount)} order is large for a ${formatCompactUsd(poolLiquidityUsd)} pool — you could lose significant value on entry and exit.`,
  };
}

export function buildPlainEnglishReceipt(report: TokenInspectionResult): string {
  const { market, safety, mint } = report;
  const lines = [
    `ClearSol Safety Check — ${market.name} (${market.symbol})`,
    `Verdict: ${safety.headline} (${safety.score}/100)`,
    `Live Price: ${formatUsd(market.priceUsd)}${market.change24h !== null ? ` (${market.change24h >= 0 ? '+' : ''}${market.change24h.toFixed(2)}% 24h)` : ''}`,
    `Liquidity: ${formatCompactUsd(market.liquidityUsd)} | 24h Volume: ${formatCompactUsd(market.volume24hUsd)}`,
    `Mint Control: ${mint.mintAuthority === null ? 'Revoked (Safe)' : safety.isRegulatedStablecoin ? 'Regulated Issuer' : 'ACTIVE (Risk)'}`,
    `Freeze Control: ${mint.freezeAuthority === null ? 'Revoked (Safe)' : safety.isRegulatedStablecoin ? 'Regulated Compliance' : 'ACTIVE (Risk)'}`,
    `Address: ${mint.address}`,
    `Verified live via Solana Mainnet RPC + CoinGecko API`,
  ];
  return lines.join('\n');
}

export function formatUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs === 0) return '$0.00';
  if (abs >= 1) {
    return value.toLocaleString('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (abs >= 0.01) {
    return value.toLocaleString('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    });
  }
  if (abs >= 0.0001) {
    return value.toLocaleString('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 6,
      maximumFractionDigits: 6,
    });
  }
  return `$${value.toFixed(8).replace(/0+$/, '')}`;
}

export function formatCompactUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return formatUsd(value);
}

export function formatTokenAmount(amount: number): string {
  if (!Number.isFinite(amount)) return '0';
  if (amount === 0) return '0';
  if (Math.abs(amount) >= 1_000_000) {
    return amount.toLocaleString('en-US', { maximumFractionDigits: 0 });
  }
  if (Math.abs(amount) >= 1) {
    return amount.toLocaleString('en-US', { maximumFractionDigits: 4 });
  }
  return amount.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

export function shortenAddress(addr: string, chars = 4): string {
  if (addr.length <= chars * 2 + 3) return addr;
  return `${addr.slice(0, chars)}…${addr.slice(-chars)}`;
}

export function formatRelativeTime(unixSeconds: number | null): string {
  if (!unixSeconds) return 'Recently';
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - unixSeconds);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function formatIsoAge(iso: string | null): string {
  if (!iso) return 'New';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'New';
  return formatRelativeTime(Math.floor(ts / 1000));
}
