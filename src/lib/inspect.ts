import { fetchMultiTokenPrices, fetchTokenCoinGeckoData } from './coingecko';
import { evaluateTokenSafety } from './safety';
import {
  classifySolanaAddress,
  CORE_SOLANA_TOKENS,
  DEFAULT_SOLANA_RPC,
  fetchWalletOnchainData,
} from './solana';
import type {
  AppSettings,
  InspectionResult,
  SolMarketData,
  WalletHolding,
} from './types';

const CORE_META_MAP = new Map(CORE_SOLANA_TOKENS.map((t) => [t.mint, t]));

export async function inspectSolanaAddress(
  rawAddress: string,
  solMarket: SolMarketData | null,
  settings: AppSettings,
): Promise<InspectionResult> {
  const address = rawAddress.trim();
  const rpcUrl = settings.solanaRpcUrl.trim() || DEFAULT_SOLANA_RPC;
  const classification = await classifySolanaAddress(address, rpcUrl);

  if (classification.kind === 'token' && classification.mint) {
    const market = await fetchTokenCoinGeckoData(address, settings);
    const safety = evaluateTokenSafety(classification.mint, market);
    return {
      kind: 'token',
      address,
      mint: classification.mint,
      market,
      safety,
    };
  }

  // Wallet flow
  const raw = await fetchWalletOnchainData(address, rpcUrl);
  const priceMap = await fetchMultiTokenPrices(
    raw.tokens.map((t) => t.mint),
    settings,
  ).catch(() => new Map());

  const solPrice = solMarket?.priceUsd ?? 0;
  const solValue = solPrice > 0 ? raw.solBalance * solPrice : null;

  const verifiedHoldings: WalletHolding[] = [
    {
      mint: 'So11111111111111111111111111111111111111112',
      symbol: 'SOL',
      name: 'Solana',
      balance: raw.solBalance,
      decimals: 9,
      priceUsd: solPrice > 0 ? solPrice : null,
      change24h: solMarket?.change24h ?? null,
      valueUsd: solValue,
      imageUrl: 'https://assets.coingecko.com/coins/images/4128/standard/solana.png',
      isNativeSol: true,
      verified: true,
    },
  ];

  const unverifiedHoldings: WalletHolding[] = [];

  for (const tok of raw.tokens) {
    const cg = priceMap.get(tok.mint);
    const fallback = CORE_META_MAP.get(tok.mint);
    const priceUsd = cg?.priceUsd ?? null;
    const valueUsd = priceUsd !== null ? tok.balance * priceUsd : null;
    const isVerified = Boolean(cg?.coingeckoCoinId || fallback || (cg?.liquidityUsd ?? 0) >= 25_000);

    const holding: WalletHolding = {
      mint: tok.mint,
      symbol: cg?.symbol || fallback?.symbol || 'UNKNOWN',
      name: cg?.name || fallback?.name || 'Unverified Token',
      balance: tok.balance,
      decimals: tok.decimals,
      priceUsd,
      change24h: null,
      valueUsd,
      imageUrl: cg?.imageUrl ?? null,
      verified: isVerified,
    };

    if (isVerified) {
      verifiedHoldings.push(holding);
    } else {
      unverifiedHoldings.push(holding);
    }
  }

  verifiedHoldings.sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1));
  unverifiedHoldings.sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1));

  const totalValueUsd = verifiedHoldings.reduce((acc, h) => acc + (h.valueUsd ?? 0), 0);

  return {
    kind: 'wallet',
    address,
    solBalance: raw.solBalance,
    totalValueUsd,
    verifiedHoldings,
    unverifiedHoldings,
    recentActivity: raw.recentActivity,
    scanMode: raw.scanMode,
  };
}
