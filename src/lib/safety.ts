import type { CoinGeckoTokenData, OnchainMintInfo, SafetyCheck, TokenSafetyReport, VerdictLevel } from './types';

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

  // 1. Mint authority check (live Solana Mainnet RPC)
  if (mint.mintAuthority === null) {
    checks.push({
      id: 'mint-authority',
      question: 'Can anyone print unlimited tokens?',
      status: 'pass',
      badge: 'No — Supply Locked',
      explanation: 'Verified on Solana Mainnet: the mint authority is permanently disabled, so nobody can create extra tokens out of thin air.',
    });
  } else if (isRegulatedStablecoin) {
    checks.push({
      id: 'mint-authority',
      question: 'Can anyone print unlimited tokens?',
      status: 'pass',
      badge: 'Regulated Issuer',
      explanation: `${REGULATED_STABLECOINS[mint.address]} retains mint control to issue and redeem 1:1 USD-backed tokens — expected for a regulated stablecoin.`,
    });
  } else {
    score -= 30;
    checks.push({
      id: 'mint-authority',
      question: 'Can anyone print unlimited tokens?',
      status: 'fail',
      badge: 'Yes — Mint Active',
      explanation: 'The creator still controls the mint key on Solana Mainnet and could issue unlimited new supply at any time, diluting holders.',
    });
  }

  // 2. Freeze authority check (live Solana Mainnet RPC)
  if (mint.freezeAuthority === null) {
    checks.push({
      id: 'freeze-authority',
      question: 'Can anyone freeze your wallet?',
      status: 'pass',
      badge: 'No — Unfreezable',
      explanation: 'Verified on Solana Mainnet: freeze authority is revoked, so no third party can lock this token inside your wallet.',
    });
  } else if (isRegulatedStablecoin) {
    checks.push({
      id: 'freeze-authority',
      question: 'Can anyone freeze your wallet?',
      status: 'warn',
      badge: 'Regulated Compliance',
      explanation: `${REGULATED_STABLECOINS[mint.address]} keeps freeze authority to comply with financial regulations. Normal for major USD stablecoins.`,
    });
    score -= 5;
  } else {
    score -= 25;
    checks.push({
      id: 'freeze-authority',
      question: 'Can anyone freeze your wallet?',
      status: 'fail',
      badge: 'Yes — Freeze Active',
      explanation: 'The token creator can freeze holder accounts on Solana Mainnet, which can block you from selling or transferring.',
    });
  }

  // 3. Liquidity check (CoinGecko Onchain DEX pools)
  const liq = market.liquidityUsd ?? 0;
  if (liq >= 250_000) {
    checks.push({
      id: 'liquidity',
      question: 'Can you easily buy or sell it?',
      status: 'pass',
      badge: `${formatCompactUsd(liq)} Liquidity`,
      explanation: `Strong trading depth across Solana DEX pools${market.topPoolDex ? ` (top pool on ${market.topPoolDex})` : ''}, so normal swaps settle smoothly with low slippage.`,
    });
  } else if (liq >= 25_000) {
    score -= 15;
    checks.push({
      id: 'liquidity',
      question: 'Can you easily buy or sell it?',
      status: 'warn',
      badge: `${formatCompactUsd(liq)} Moderate`,
      explanation: 'Modest pool liquidity. Small trades work fine, but larger buys or sells can move the price significantly.',
    });
  } else {
    score -= 35;
    checks.push({
      id: 'liquidity',
      question: 'Can you easily buy or sell it?',
      status: 'fail',
      badge: liq > 0 ? `${formatCompactUsd(liq)} Very Thin` : 'No Active Pool',
      explanation: 'Very little or no DEX liquidity found on CoinGecko Onchain. You may not be able to sell this token back into SOL or USD.',
    });
  }

  // 4. Activity / Honeypot check (CoinGecko 24h volume & txns)
  const vol = market.volume24hUsd ?? 0;
  const buys = market.txns24hBuys ?? 0;
  const sells = market.txns24hSells ?? 0;
  if (market.isHoneypot) {
    score = Math.min(score, 15);
    checks.push({
      id: 'activity',
      question: 'Are people genuinely trading it?',
      status: 'fail',
      badge: 'Honeypot Flagged',
      explanation: 'CoinGecko Onchain flags potential honeypot behavior — buyers may be unable to sell. Avoid interacting with this token.',
    });
  } else if (vol >= 50_000) {
    const txnNote = buys + sells > 0 ? ` (${buys.toLocaleString()} buys, ${sells.toLocaleString()} sells)` : '';
    checks.push({
      id: 'activity',
      question: 'Are people genuinely trading it?',
      status: 'pass',
      badge: `${formatCompactUsd(vol)} / 24h`,
      explanation: `Active two-way market over the past 24 hours${txnNote}, indicating real buyer and seller demand.`,
    });
  } else if (vol >= 5_000) {
    score -= 10;
    checks.push({
      id: 'activity',
      question: 'Are people genuinely trading it?',
      status: 'warn',
      badge: `${formatCompactUsd(vol)} / 24h`,
      explanation: 'Light trading activity in the last 24 hours. Double-check the token address before committing meaningful funds.',
    });
  } else {
    score -= 20;
    checks.push({
      id: 'activity',
      question: 'Are people genuinely trading it?',
      status: 'fail',
      badge: vol > 0 ? `${formatCompactUsd(vol)} Low Volume` : 'Dormant',
      explanation: 'Almost no trading volume recorded in the past 24 hours — this token may be inactive or newly created.',
    });
  }

  // 5. CoinGecko catalog & trust verification
  if (market.coingeckoCoinId || market.gtVerified) {
    checks.push({
      id: 'coingecko-verified',
      question: 'Is it recognized by CoinGecko?',
      status: 'pass',
      badge: market.coingeckoCoinId ? 'Listed on CoinGecko' : 'Verified Metadata',
      explanation: market.gtScore !== null
        ? `Recognized in CoinGecko's catalog with an on-chain trust score of ${Math.round(market.gtScore)}/100.`
        : 'Recognized and tracked in CoinGecko\'s verified token catalog.',
    });
  } else {
    score -= 12;
    checks.push({
      id: 'coingecko-verified',
      question: 'Is it recognized by CoinGecko?',
      status: 'warn',
      badge: 'Unlisted Token',
      explanation: 'Not yet listed in CoinGecko\'s main catalog. Many legitimate new Solana tokens start unlisted, so verify the mint address from the project\'s official site.',
    });
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  let verdict: VerdictLevel;
  let headline: string;
  let summary: string;

  if (market.isHoneypot || score < 45) {
    verdict = 'danger';
    headline = 'High Risk — Be Very Careful';
    summary = 'Multiple safety red flags detected across Solana Mainnet and CoinGecko data. Do not send funds unless you independently verified this contract.';
  } else if (score < 75) {
    verdict = 'caution';
    headline = 'Proceed with Caution';
    summary = 'Some signals look fine, but there are gaps in liquidity, trading volume, or token permissions. Only spend what you are comfortable losing.';
  } else {
    verdict = 'safe';
    headline = isRegulatedStablecoin ? 'Established Regulated Stablecoin' : 'Looks Well-Established';
    summary = isRegulatedStablecoin
      ? 'Widely traded USD stablecoin with deep liquidity on Solana and verified CoinGecko market data.'
      : 'Verified market liquidity, active 24h trading, and safe on-chain token controls confirmed directly on Solana Mainnet.';
  }

  return { score, verdict, headline, summary, checks, isRegulatedStablecoin };
}

export function formatUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs === 0) return '$0.00';
  if (abs >= 1) {
    return value.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (abs >= 0.01) {
    return value.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 4, maximumFractionDigits: 4 });
  }
  if (abs >= 0.0001) {
    return value.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 6, maximumFractionDigits: 6 });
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
