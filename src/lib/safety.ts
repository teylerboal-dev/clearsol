import type { Lang } from './i18n';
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
  lang: Lang = 'en',
): TokenSafetyReport {
  const zh = lang === 'zh';
  const isRegulatedStablecoin = mint.address in REGULATED_STABLECOINS;
  const checks: SafetyCheck[] = [];
  let score = 100;

  if (mint.mintAuthority === null) {
    checks.push({
      id: 'mint-authority',
      question: zh ? '有人能偷偷无限增发砸盘吗？' : 'Can anyone print unlimited coins?',
      status: 'pass',
      badge: zh ? '不能 — 总量锁死' : 'No — Supply Locked',
      explanation: zh
        ? '已在 Solana 主网核验：增发权限已永久销毁，项目方无法凭空多印新币稀释你的资产。'
        : 'Verified on Solana Mainnet: mint permission is permanently revoked, so nobody can print extra coins out of thin air.',
    });
  } else if (isRegulatedStablecoin) {
    checks.push({
      id: 'mint-authority',
      question: zh ? '有人能偷偷无限增发砸盘吗？' : 'Can anyone print unlimited coins?',
      status: 'pass',
      badge: zh ? '合规美元发行方' : 'Regulated Issuer',
      explanation: zh
        ? `${REGULATED_STABLECOINS[mint.address]} 保留铸币权限用于 1:1 美元充提兑付，正规稳定币皆如此。`
        : `${REGULATED_STABLECOINS[mint.address]} keeps mint control to issue and redeem 1:1 USD-backed reserves — normal for regulated stablecoins.`,
    });
  } else {
    score -= 30;
    checks.push({
      id: 'mint-authority',
      question: zh ? '有人能偷偷无限增发砸盘吗？' : 'Can anyone print unlimited coins?',
      status: 'fail',
      badge: zh ? '能 — 增发未关' : 'Yes — Mint Active',
      explanation: zh
        ? '创建者手里仍握着增发私钥，随时可以无限印新币砸盘，极高风险。'
        : 'The creator still controls the mint key on Solana Mainnet and can print unlimited new supply at any time.',
    });
  }

  if (mint.freezeAuthority === null) {
    checks.push({
      id: 'freeze-authority',
      question: zh ? '有人能冻结你的钱包让你卖不掉吗？' : 'Can anyone freeze your wallet?',
      status: 'pass',
      badge: zh ? '不能 — 无法冻结' : 'No — Unfreezable',
      explanation: zh
        ? '已在 Solana 主网核验：冻结权限已关闭，没有任何人可以把这个币锁死在你的钱包里。'
        : 'Verified on Solana Mainnet: freeze permission is disabled, so nobody can lock this coin inside your wallet.',
    });
  } else if (isRegulatedStablecoin) {
    checks.push({
      id: 'freeze-authority',
      question: zh ? '有人能冻结你的钱包让你卖不掉吗？' : 'Can anyone freeze your wallet?',
      status: 'warn',
      badge: zh ? '合规监管权限' : 'Compliance Control',
      explanation: zh
        ? `${REGULATED_STABLECOINS[mint.address]} 按金融法规保留冻结权限，属于主流美元稳定币的正常机制。`
        : `${REGULATED_STABLECOINS[mint.address]} keeps freeze control to follow financial laws — standard for major USD stablecoins.`,
    });
    score -= 5;
  } else {
    score -= 25;
    checks.push({
      id: 'freeze-authority',
      question: zh ? '有人能冻结你的钱包让你卖不掉吗？' : 'Can anyone freeze your wallet?',
      status: 'fail',
      badge: zh ? '能 — 冻结未关' : 'Yes — Freeze Active',
      explanation: zh
        ? '项目方可以单方面冻结持币人的钱包，导致你买进去之后根本转不出、卖不掉。'
        : 'The creator can freeze individual holder wallets on Solana Mainnet, which can block you from selling or transferring.',
    });
  }

  const liq = market.liquidityUsd ?? 0;
  if (liq >= 250_000) {
    checks.push({
      id: 'liquidity',
      question: zh ? '买进去之后容易卖回美元吗？' : 'Can you easily sell back into dollars?',
      status: 'pass',
      badge: zh ? `${formatCompactUsd(liq)} 资金池深` : `${formatCompactUsd(liq)} Deep Pool`,
      explanation: zh
        ? `资金池很深${market.topPoolDex ? `（主力市场 ${market.topPoolDex}）` : ''}，普通金额买卖顺畅，不容易因为滑点亏钱。`
        : `Deep trading liquidity across Solana markets${market.topPoolDex ? ` (led by ${market.topPoolDex})` : ''}, so everyday trades sell smoothly with tiny slippage.`,
    });
  } else if (liq >= 25_000) {
    score -= 15;
    checks.push({
      id: 'liquidity',
      question: zh ? '买进去之后容易卖回美元吗？' : 'Can you easily sell back into dollars?',
      status: 'warn',
      badge: zh ? `${formatCompactUsd(liq)} 池子中等` : `${formatCompactUsd(liq)} Modest Pool`,
      explanation: zh
        ? '资金池不算大，小额买卖没问题，但金额一大就容易产生明显滑点损耗。'
        : 'Moderate pool depth. Small trades work fine, but larger buys or sells can noticeably move the price.',
    });
  } else {
    score -= 35;
    checks.push({
      id: 'liquidity',
      question: zh ? '买进去之后容易卖回美元吗？' : 'Can you easily sell back into dollars?',
      status: 'fail',
      badge:
        liq > 0
          ? zh
            ? `${formatCompactUsd(liq)} 池子极浅`
            : `${formatCompactUsd(liq)} Very Thin`
          : zh
            ? '无活跃交易池'
            : 'No Active Pool',
      explanation: zh
        ? '资金池极浅或根本没有交易深度，买进去后大概率卖不出去或直接腰斩。'
        : 'Very little or no trading depth found. Selling back into SOL or USD may fail or cause heavy price loss.',
    });
  }

  const vol = market.volume24hUsd ?? 0;
  const buys = market.txns24hBuys ?? 0;
  const sells = market.txns24hSells ?? 0;
  if (market.isHoneypot) {
    score = Math.min(score, 15);
    checks.push({
      id: 'activity',
      question: zh ? '真的有正常人在买卖吗？' : 'Are real people buying and selling?',
      status: 'fail',
      badge: zh ? '疑似貔貅盘' : 'Honeypot Flagged',
      explanation: zh
        ? 'CoinGecko 链上风控已标记疑似貔貅盘（只能买不能卖），请立刻远离！'
        : 'CoinGecko Onchain flags honeypot behavior — buyers may be blocked from selling. Stay away.',
    });
  } else if (vol >= 50_000) {
    const txnNote =
      buys + sells > 0
        ? zh
          ? `（主池 ${buys.toLocaleString()} 笔买入 / ${sells.toLocaleString()} 笔卖出）`
          : ` (${buys.toLocaleString()} buys, ${sells.toLocaleString()} sells on top pool)`
        : '';
    checks.push({
      id: 'activity',
      question: zh ? '真的有正常人在买卖吗？' : 'Are real people buying and selling?',
      status: 'pass',
      badge: `${formatCompactUsd(vol)} / 24h`,
      explanation: zh
        ? `过去 24 小时有真实双向换手${txnNote}，市场活跃。`
        : `Healthy two-way trading over the last 24 hours${txnNote}, showing real market demand.`,
    });
  } else if (vol >= 5_000) {
    score -= 10;
    checks.push({
      id: 'activity',
      question: zh ? '真的有正常人在买卖吗？' : 'Are real people buying and selling?',
      status: 'warn',
      badge: `${formatCompactUsd(vol)} / 24h`,
      explanation: zh
        ? '过去 24 小时成交偏清淡，投入大钱前务必通过官网核对合约地址。'
        : 'Light trading activity over the last day. Double-check the address from an official source first.',
    });
  } else {
    score -= 20;
    checks.push({
      id: 'activity',
      question: zh ? '真的有正常人在买卖吗？' : 'Are real people buying and selling?',
      status: 'fail',
      badge:
        vol > 0
          ? zh
            ? `${formatCompactUsd(vol)} 极清淡`
            : `${formatCompactUsd(vol)} Quiet`
          : zh
            ? '几乎无交易'
            : 'Dormant',
      explanation: zh
        ? '过去 24 小时几乎没人交易，可能是僵尸币、刚发几分钟的新盘或已被放弃。'
        : 'Almost no trading volume in the past 24 hours — this coin may be inactive, brand-new, or abandoned.',
    });
  }

  if (market.coingeckoCoinId || market.gtVerified) {
    checks.push({
      id: 'coingecko-verified',
      question: zh ? '已被 CoinGecko 正规收录吗？' : 'Is it recognized by CoinGecko?',
      status: 'pass',
      badge: market.coingeckoCoinId
        ? zh
          ? 'CoinGecko 已收录'
          : 'CoinGecko Listed'
        : zh
          ? '信息已核验'
          : 'Verified Info',
      explanation:
        market.gtScore !== null
          ? zh
            ? `已被 CoinGecko 官方目录收录，链上信誉综合评分 ${Math.round(market.gtScore)}/100。`
            : `Tracked in CoinGecko's catalog with an on-chain trust score of ${Math.round(market.gtScore)}/100.`
          : zh
            ? '已被 CoinGecko 官方代币目录识别与追踪。'
            : "Recognized in CoinGecko's verified Solana catalog.",
    });
  } else {
    score -= 12;
    checks.push({
      id: 'coingecko-verified',
      question: zh ? '已被 CoinGecko 正规收录吗？' : 'Is it recognized by CoinGecko?',
      status: 'warn',
      badge: zh ? '未收录长尾新币' : 'Unlisted New Coin',
      explanation: zh
        ? '尚未进入 CoinGecko 主目录。很多新发 Solana 小币早期未收录，务必自己核对来源。'
        : 'Not yet listed in CoinGecko’s main catalog. New Solana coins often start unlisted — double-check the source.',
    });
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  let verdict: VerdictLevel;
  let headline: string;
  let summary: string;

  if (market.isHoneypot || score < 45) {
    verdict = 'danger';
    headline = zh ? '高风险红灯 — 先别急着买' : 'High Risk — Pause Before Buying';
    summary = zh
      ? '在 Solana 合约权限或交易深度上发现多项明显红旗，除非你完全核实过来源，否则不要转钱。'
      : 'Multiple safety red flags detected across Solana permissions and trading depth. Do not send money unless independently verified.';
  } else if (score < 75) {
    verdict = 'caution';
    headline = zh ? '黄灯提醒 — 谨慎小额参与' : 'Proceed with Caution';
    summary = zh
      ? '部分指标正常，但在资金池深度、活跃度或权限方面仍有隐患，只用能承受亏损的闲钱。'
      : 'Some checks pass, but gaps remain in pool depth, volume, or permissions. Only risk money you can comfortably lose.';
  } else {
    verdict = 'safe';
    headline = isRegulatedStablecoin
      ? zh
        ? '绿灯 — 主流合规美元稳定币'
        : 'Established Regulated Stablecoin'
      : zh
        ? '绿灯 — 较成熟的 Solana 主流币'
        : 'Well-Established Solana Coin';
    summary = isRegulatedStablecoin
      ? zh
        ? '交易深度极高、CoinGecko 认证的主流美元稳定币，适合日常收付款与避险。'
        : 'Widely traded USD stablecoin with deep Solana liquidity and verified CoinGecko market data.'
      : zh
        ? '资金池深、买卖活跃，且已在 Solana 主网核实增发与冻结权限均已关闭。'
        : 'Deep market liquidity, healthy two-way trading, and locked on-chain permissions verified directly on Solana Mainnet.';
  }

  return { score, verdict, headline, summary, checks, isRegulatedStablecoin };
}

export function computePriceReality(
  points: OhlcvPoint[],
  timeframe: ChartTimeframe,
  symbol: string,
  lang: Lang = 'en',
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

  let plainSummary: string;
  if (lang === 'zh') {
    const periodZh =
      timeframe === '24h' ? '24 小时前' : timeframe === '7d' ? '7 天前' : '30 天前';
    const dirZh = returnPct >= 0 ? '涨了' : '跌了';
    plainSummary = `如果你 ${periodZh}买了 $100 的 ${symbol}，现在值 ${formatUsd(valueOf100Usd)}（${dirZh} ${Math.abs(returnPct).toFixed(1)}%）。期间最高与最低振幅 ${swingPct.toFixed(1)}%。`;
  } else {
    const periodWord =
      timeframe === '24h' ? '24 hours ago' : timeframe === '7d' ? '7 days ago' : '30 days ago';
    const directionWord = returnPct >= 0 ? 'up' : 'down';
    plainSummary = `If you put $100 into ${symbol} ${periodWord}, it would be worth ${formatUsd(valueOf100Usd)} today (${directionWord} ${Math.abs(returnPct).toFixed(1)}%). Price swung ${swingPct.toFixed(1)}% from low to high.`;
  }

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
  lang: Lang = 'en',
): SwapImpactEstimate | null {
  if (!Number.isFinite(usdAmount) || usdAmount <= 0 || !tokenPriceUsd || tokenPriceUsd <= 0) {
    return null;
  }
  const zh = lang === 'zh';
  const tokensReceived = usdAmount / tokenPriceUsd;
  const solEquivalent = solPriceUsd && solPriceUsd > 0 ? usdAmount / solPriceUsd : null;

  if (!poolLiquidityUsd || poolLiquidityUsd <= 0) {
    return {
      usdAmount,
      tokensReceived,
      solEquivalent,
      estimatedImpactPct: null,
      severity: 'unknown',
      guidance: zh
        ? `暂未查到 ${symbol} 的活跃资金池深度，无法估算滑点，买之前务必小心。`
        : `No active pool depth found to estimate slippage for ${symbol}. Check liquidity carefully before buying.`,
    };
  }

  const quoteReserve = poolLiquidityUsd / 2;
  const estimatedImpactPct = (usdAmount / (quoteReserve + usdAmount)) * 100;

  if (estimatedImpactPct < 0.5) {
    return {
      usdAmount,
      tokensReceived,
      solEquivalent,
      estimatedImpactPct,
      severity: 'low',
      guidance: zh
        ? `下单很丝滑：${formatUsd(usdAmount)} 相对 ${formatCompactUsd(poolLiquidityUsd)} 的主池来说非常小，几乎不亏滑点。`
        : `Smooth trade size. A ${formatUsd(usdAmount)} order is tiny compared to the ${formatCompactUsd(poolLiquidityUsd)} pool.`,
    };
  }
  if (estimatedImpactPct < 2.5) {
    return {
      usdAmount,
      tokensReceived,
      solEquivalent,
      estimatedImpactPct,
      severity: 'medium',
      guidance: zh
        ? `会有一定滑点（约 ${estimatedImpactPct.toFixed(2)}%），建议拆成小笔分批买，并设好滑点上限。`
        : `Noticeable price impact (~${estimatedImpactPct.toFixed(2)}%). Consider splitting into smaller orders with a tight slippage limit.`,
    };
  }
  return {
    usdAmount,
    tokensReceived,
    solEquivalent,
    estimatedImpactPct,
    severity: 'high',
    guidance: zh
      ? `滑点冲击很大（约 ${estimatedImpactPct.toFixed(1)}%）：${formatUsd(usdAmount)} 对 ${formatCompactUsd(poolLiquidityUsd)} 的小池子来说太大，一买一卖损耗会很重。`
      : `High price impact (~${estimatedImpactPct.toFixed(1)}%). A ${formatUsd(usdAmount)} order is large for a ${formatCompactUsd(poolLiquidityUsd)} pool — you could lose significant value entering and exiting.`,
  };
}

export function buildPlainEnglishReceipt(report: TokenInspectionResult, lang: Lang = 'en'): string {
  const { market, safety, mint } = report;
  if (lang === 'zh') {
    return [
      `ClearSol 防骗体检 — ${market.name} (${market.symbol})`,
      `结论：${safety.headline}（${safety.score}/100）`,
      `实时价格：${formatUsd(market.priceUsd)}${market.change24h !== null ? `（24h ${market.change24h >= 0 ? '+' : ''}${market.change24h.toFixed(2)}%）` : ''}`,
      `资金池深度：${formatCompactUsd(market.liquidityUsd)} | 24h 成交额：${formatCompactUsd(market.volume24hUsd)}`,
      `能否乱增发：${mint.mintAuthority === null ? '不能（已销毁）' : safety.isRegulatedStablecoin ? '合规发行方' : '可以（高风险）'}`,
      `能否冻钱包：${mint.freezeAuthority === null ? '不能（已销毁）' : safety.isRegulatedStablecoin ? '合规权限' : '可以（高风险）'}`,
      `合约地址：${mint.address}`,
      `数据来源：Solana 主网实时核验 + CoinGecko API`,
    ].join('\n');
  }
  return [
    `ClearSol Safety Check — ${market.name} (${market.symbol})`,
    `Verdict: ${safety.headline} (${safety.score}/100)`,
    `Live Price: ${formatUsd(market.priceUsd)}${market.change24h !== null ? ` (${market.change24h >= 0 ? '+' : ''}${market.change24h.toFixed(2)}% 24h)` : ''}`,
    `Pool Depth: ${formatCompactUsd(market.liquidityUsd)} | 24h Volume: ${formatCompactUsd(market.volume24hUsd)}`,
    `Can print more?: ${mint.mintAuthority === null ? 'No (Locked)' : safety.isRegulatedStablecoin ? 'Regulated Issuer' : 'YES (Risk)'}`,
    `Can freeze wallet?: ${mint.freezeAuthority === null ? 'No (Unfreezable)' : safety.isRegulatedStablecoin ? 'Regulated Compliance' : 'YES (Risk)'}`,
    `Address: ${mint.address}`,
    `Verified live via Solana Mainnet + CoinGecko API`,
  ].join('\n');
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

export function formatRelativeTime(unixSeconds: number | null, lang: Lang = 'en'): string {
  if (!unixSeconds) return lang === 'zh' ? '刚刚' : 'Recently';
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - unixSeconds);
  if (lang === 'zh') {
    if (diff < 60) return `${diff}秒前`;
    if (diff < 3600) return `${Math.floor(diff / 60)}分钟前`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}小时前`;
    return `${Math.floor(diff / 86400)}天前`;
  }
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function formatIsoAge(iso: string | null, lang: Lang = 'en'): string {
  if (!iso) return lang === 'zh' ? '刚上线' : 'New';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return lang === 'zh' ? '刚上线' : 'New';
  return formatRelativeTime(Math.floor(ts / 1000), lang);
}
