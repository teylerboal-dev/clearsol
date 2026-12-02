export type VerdictLevel = 'safe' | 'caution' | 'danger';
export type CheckStatus = 'pass' | 'warn' | 'fail';

export interface AppSettings {
  coingeckoProKey: string;
  solanaRpcUrl: string;
}

export interface SolMarketData {
  priceUsd: number;
  change24h: number | null;
  marketCapUsd: number | null;
  source: 'coingecko-pro' | 'coingecko-public';
}

export interface OnchainMintInfo {
  address: string;
  decimals: number;
  supplyRaw: string;
  supplyUi: number;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  programOwner: string;
}

export interface CoinGeckoTokenData {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  imageUrl: string | null;
  priceUsd: number | null;
  change24h: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  gtScore: number | null;
  gtVerified: boolean;
  coingeckoCoinId: string | null;
  isHoneypot: boolean;
  holdersCount: number | null;
  top10HoldersPct: number | null;
  topPoolName: string | null;
  topPoolDex: string | null;
  txns24hBuys: number | null;
  txns24hSells: number | null;
  website: string | null;
  description: string | null;
  source: 'coingecko-pro' | 'coingecko-public';
}

export interface SafetyCheck {
  id: string;
  question: string;
  status: CheckStatus;
  badge: string;
  explanation: string;
}

export interface TokenSafetyReport {
  score: number;
  verdict: VerdictLevel;
  headline: string;
  summary: string;
  checks: SafetyCheck[];
  isRegulatedStablecoin: boolean;
}

export interface TokenInspectionResult {
  kind: 'token';
  address: string;
  mint: OnchainMintInfo;
  market: CoinGeckoTokenData;
  safety: TokenSafetyReport;
}

export interface WalletHolding {
  mint: string;
  symbol: string;
  name: string;
  balance: number;
  decimals: number;
  priceUsd: number | null;
  change24h: number | null;
  valueUsd: number | null;
  imageUrl: string | null;
  isNativeSol?: boolean;
  verified: boolean;
}

export interface WalletActivity {
  signature: string;
  blockTime: number | null;
  status: 'confirmed' | 'failed';
  memo: string | null;
}

export interface WalletInspectionResult {
  kind: 'wallet';
  address: string;
  solBalance: number;
  totalValueUsd: number;
  verifiedHoldings: WalletHolding[];
  unverifiedHoldings: WalletHolding[];
  recentActivity: WalletActivity[];
  scanMode: 'full-rpc' | 'ata-core';
}

export type InspectionResult = TokenInspectionResult | WalletInspectionResult;

export interface TrendingToken {
  mint: string;
  symbol: string;
  name: string;
  priceUsd: number | null;
  change24h: number | null;
  liquidityUsd: number | null;
  imageUrl: string | null;
}
