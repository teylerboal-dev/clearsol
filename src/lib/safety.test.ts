import { describe, expect, it } from 'vitest';
import { parseHoneypotFlag } from './coingecko';
import {
  evaluateTokenSafety,
  formatCompactUsd,
  formatTokenAmount,
  formatUsd,
  shortenAddress,
} from './safety';
import {
  buildSolanaPayUri,
  deriveAssociatedTokenAddress,
  isValidSolanaAddress,
} from './solana';
import type { CoinGeckoTokenData, OnchainMintInfo } from './types';

const baseMint: OnchainMintInfo = {
  address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  decimals: 5,
  supplyRaw: '8800000000000000000',
  supplyUi: 88_000_000_000_000,
  mintAuthority: null,
  freezeAuthority: null,
  programOwner: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
};

const baseMarket: CoinGeckoTokenData = {
  address: baseMint.address,
  name: 'Bonk',
  symbol: 'BONK',
  decimals: 5,
  imageUrl: null,
  priceUsd: 0.000021,
  change24h: 3.4,
  liquidityUsd: 4_500_000,
  volume24hUsd: 2_800_000,
  fdvUsd: 1_800_000_000,
  marketCapUsd: 1_600_000_000,
  gtScore: 84,
  gtVerified: true,
  coingeckoCoinId: 'bonk',
  isHoneypot: false,
  holdersCount: 750_000,
  top10HoldersPct: 22,
  topPoolName: 'BONK / SOL',
  topPoolDex: 'Raydium',
  txns24hBuys: 4100,
  txns24hSells: 3900,
  website: 'https://bonkcoin.com',
  description: null,
  source: 'coingecko-public',
};

describe('evaluateTokenSafety', () => {
  it('rates a verified, liquid token with revoked authorities as safe (100/100)', () => {
    const report = evaluateTokenSafety(baseMint, baseMarket);
    expect(report.verdict).toBe('safe');
    expect(report.score).toBe(100);
    expect(report.checks).toHaveLength(5);
    expect(report.checks.every((c) => c.status === 'pass')).toBe(true);
  });

  it('recognizes official regulated USDC without triggering a false danger alarm', () => {
    const usdcMint: OnchainMintInfo = {
      ...baseMint,
      address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      mintAuthority: 'BJE5MMbqXjVwjAF7oxwPYXnTXDyspzZyt4vwenNw5ruG',
      freezeAuthority: '7dGbd2QZcCKcTndnHcTL8q7SMVXAkp688NTQYwrRCrar',
    };
    const usdcMarket: CoinGeckoTokenData = {
      ...baseMarket,
      address: usdcMint.address,
      name: 'USD Coin',
      symbol: 'USDC',
      priceUsd: 1.0,
      coingeckoCoinId: 'usd-coin',
    };
    const report = evaluateTokenSafety(usdcMint, usdcMarket);
    expect(report.isRegulatedStablecoin).toBe(true);
    expect(report.verdict).toBe('safe');
    expect(report.score).toBeGreaterThanOrEqual(90);
    expect(report.headline).toContain('Stablecoin');
  });

  it('flags active mint + freeze + thin liquidity as high risk', () => {
    const riskyMint: OnchainMintInfo = {
      ...baseMint,
      address: '11111111111111111111111111111111',
      mintAuthority: '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY',
      freezeAuthority: '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY',
    };
    const riskyMarket: CoinGeckoTokenData = {
      ...baseMarket,
      address: riskyMint.address,
      liquidityUsd: 400,
      volume24hUsd: 120,
      coingeckoCoinId: null,
      gtVerified: false,
    };
    const report = evaluateTokenSafety(riskyMint, riskyMarket);
    expect(report.verdict).toBe('danger');
    expect(report.score).toBeLessThan(30);
  });

  it('caps score at 15 and marks danger when honeypot is flagged', () => {
    const report = evaluateTokenSafety(baseMint, { ...baseMarket, isHoneypot: true });
    expect(report.verdict).toBe('danger');
    expect(report.score).toBeLessThanOrEqual(15);
  });

  it('parses GeckoTerminal string/boolean is_honeypot values without false positives on "unknown" or "no"', () => {
    expect(parseHoneypotFlag('unknown')).toBe(false);
    expect(parseHoneypotFlag('no')).toBe(false);
    expect(parseHoneypotFlag(false)).toBe(false);
    expect(parseHoneypotFlag(null)).toBe(false);
    expect(parseHoneypotFlag('yes')).toBe(true);
    expect(parseHoneypotFlag('TRUE')).toBe(true);
    expect(parseHoneypotFlag(true)).toBe(true);
  });
});

describe('Solana helpers & Solana Pay URI', () => {
  it('validates real Base58 Solana addresses and rejects garbage', () => {
    expect(isValidSolanaAddress('86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY')).toBe(true);
    expect(isValidSolanaAddress('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263')).toBe(true);
    expect(isValidSolanaAddress('0x9508d2c849fc455d35db29d7992c024144e0ea57')).toBe(false);
    expect(isValidSolanaAddress('not-an-address')).toBe(false);
  });

  it('derives deterministic Associated Token Addresses (ATA)', () => {
    const ata = deriveAssociatedTokenAddress(
      '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY',
      'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    );
    expect(isValidSolanaAddress(ata)).toBe(true);
    expect(ata).not.toBe('86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY');
  });

  it('builds spec-compliant Solana Pay URIs for SOL and SPL tokens', () => {
    const uri = buildSolanaPayUri({
      recipient: '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY',
      amount: 0.25,
      label: 'ClearSol',
      message: 'Coffee split',
    });
    expect(uri).toBe(
      'solana:86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY?amount=0.25&label=ClearSol&message=Coffee+split',
    );

    const splUri = buildSolanaPayUri({
      recipient: '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY',
      amount: 15,
      splToken: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    });
    expect(splUri).toContain('spl-token=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');
    expect(splUri).toContain('amount=15');
  });
});

describe('formatters', () => {
  it('formats USD, compact USD, token amounts, and short addresses cleanly', () => {
    expect(formatUsd(1234.5)).toBe('$1,234.50');
    expect(formatUsd(0.000021)).toBe('$0.000021');
    expect(formatCompactUsd(1_450_000)).toBe('$1.45M');
    expect(formatTokenAmount(1234.56789)).toBe('1,234.5679');
    expect(shortenAddress('86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY')).toBe('86xC…2MMY');
  });
});
