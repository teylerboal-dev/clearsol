import { PublicKey } from '@solana/web3.js';
import type { OnchainMintInfo, WalletActivity } from './types';

export const DEFAULT_SOLANA_RPC = 'https://solana.publicnode.com';
export const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
export const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');

export interface KnownTokenMeta {
  mint: string;
  symbol: string;
  name: string;
  coingeckoId: string;
  imageUrl?: string;
}

export const CORE_SOLANA_TOKENS: readonly KnownTokenMeta[] = [
  { mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', symbol: 'USDC', name: 'USD Coin', coingeckoId: 'usd-coin', imageUrl: 'https://assets.coingecko.com/coins/images/6319/standard/usdc.png' },
  { mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', symbol: 'USDT', name: 'Tether USD', coingeckoId: 'tether', imageUrl: 'https://assets.coingecko.com/coins/images/325/standard/Tether.png' },
  { mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', symbol: 'JUP', name: 'Jupiter', coingeckoId: 'jupiter-exchange-solana', imageUrl: 'https://assets.coingecko.com/coins/images/34188/standard/jup.png' },
  { mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', symbol: 'BONK', name: 'Bonk', coingeckoId: 'bonk', imageUrl: 'https://assets.coingecko.com/coins/images/28600/standard/bonk.jpg' },
  { mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', symbol: 'WIF', name: 'dogwifhat', coingeckoId: 'dogwifcoin' },
  { mint: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3', symbol: 'PYTH', name: 'Pyth Network', coingeckoId: 'pyth-network' },
  { mint: 'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn', symbol: 'JitoSOL', name: 'Jito Staked SOL', coingeckoId: 'jito-staked-sol' },
  { mint: 'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So', symbol: 'mSOL', name: 'Marinade Staked SOL', coingeckoId: 'msol' },
  { mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', symbol: 'RAY', name: 'Raydium', coingeckoId: 'raydium' },
  { mint: 'orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE', symbol: 'ORCA', name: 'Orca', coingeckoId: 'orca' },
  { mint: 'rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof', symbol: 'RENDER', name: 'Render Token', coingeckoId: 'render-token' },
  { mint: 'hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux', symbol: 'HNT', name: 'Helium', coingeckoId: 'helium' },
  { mint: '2zMMhcVQEXDtdEjfvsFS7S7D5oUodfJHE8vd1gnBouau', symbol: 'PENGU', name: 'Pudgy Penguins', coingeckoId: 'pudgy-penguins' },
  { mint: '7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr', symbol: 'POPCAT', name: 'Popcat', coingeckoId: 'popcat' },
  { mint: 'So11111111111111111111111111111111111111112', symbol: 'WSOL', name: 'Wrapped SOL', coingeckoId: 'solana', imageUrl: 'https://assets.coingecko.com/coins/images/4128/standard/solana.png' },
];

export function isValidSolanaAddress(input: string): boolean {
  const trimmed = input.trim();
  if (trimmed.length < 32 || trimmed.length > 44) return false;
  try {
    new PublicKey(trimmed);
    return true;
  } catch {
    return false;
  }
}

export function deriveAssociatedTokenAddress(owner: string, mint: string): string {
  const ownerKey = new PublicKey(owner);
  const mintKey = new PublicKey(mint);
  const [ata] = PublicKey.findProgramAddressSync(
    [ownerKey.toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), mintKey.toBuffer()],
    ASSOCIATED_TOKEN_PROGRAM_ID,
  );
  return ata.toBase58();
}

export interface SolanaPayParams {
  recipient: string;
  amount?: number | string;
  splToken?: string;
  label?: string;
  message?: string;
  memo?: string;
}

export function buildSolanaPayUri(params: SolanaPayParams): string {
  const recipient = params.recipient.trim();
  if (!isValidSolanaAddress(recipient)) {
    throw new Error('Invalid Solana recipient address');
  }
  const search = new URLSearchParams();
  if (params.amount !== undefined && params.amount !== '') {
    const num = typeof params.amount === 'number' ? params.amount : Number(params.amount);
    if (Number.isFinite(num) && num > 0) {
      search.set('amount', num.toFixed(6).replace(/\.?0+$/, ''));
    }
  }
  if (params.splToken && isValidSolanaAddress(params.splToken)) {
    search.set('spl-token', params.splToken.trim());
  }
  if (params.label?.trim()) {
    search.set('label', params.label.trim());
  }
  if (params.message?.trim()) {
    search.set('message', params.message.trim());
  }
  if (params.memo?.trim()) {
    search.set('memo', params.memo.trim());
  }
  const qs = search.toString();
  return qs ? `solana:${recipient}?${qs}` : `solana:${recipient}`;
}

async function rpcCall<T>(rpcUrl: string, method: string, params: unknown[]): Promise<T> {
  const url = rpcUrl.trim() || DEFAULT_SOLANA_RPC;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!res.ok) {
    throw new Error(`Solana RPC error (${res.status})`);
  }
  const json = (await res.json()) as { result?: T; error?: { code?: number; message?: string } };
  if (json.error) {
    throw new Error(json.error.message || 'Solana RPC returned an error');
  }
  return json.result as T;
}

export interface AddressClassification {
  kind: 'token' | 'wallet';
  mint?: OnchainMintInfo;
}

interface ParsedAccountValue {
  owner?: string;
  data?: {
    program?: string;
    parsed?: {
      type?: string;
      info?: {
        decimals?: number;
        supply?: string;
        mintAuthority?: string | null;
        freezeAuthority?: string | null;
        mint?: string;
        tokenAmount?: { uiAmount?: number; decimals?: number };
      };
    };
  };
}

export async function classifySolanaAddress(
  address: string,
  rpcUrl: string,
): Promise<AddressClassification> {
  const clean = address.trim();
  if (!isValidSolanaAddress(clean)) {
    throw new Error('That does not look like a valid Solana address (should be 32–44 characters).');
  }
  const result = await rpcCall<{ value: ParsedAccountValue | null }>(rpcUrl, 'getAccountInfo', [
    clean,
    { encoding: 'jsonParsed' },
  ]);
  const val = result?.value;
  const parsed = val?.data?.parsed;
  if (parsed?.type === 'mint' && parsed.info) {
    const decimals = parsed.info.decimals ?? 0;
    const supplyRaw = parsed.info.supply ?? '0';
    const supplyUi = Number(supplyRaw) / Math.pow(10, decimals);
    return {
      kind: 'token',
      mint: {
        address: clean,
        decimals,
        supplyRaw,
        supplyUi: Number.isFinite(supplyUi) ? supplyUi : 0,
        mintAuthority: parsed.info.mintAuthority ?? null,
        freezeAuthority: parsed.info.freezeAuthority ?? null,
        programOwner: val?.owner ?? TOKEN_PROGRAM_ID.toBase58(),
      },
    };
  }
  return { kind: 'wallet' };
}

export interface RawTokenBalance {
  mint: string;
  balance: number;
  decimals: number;
}

export interface RawWalletOnchainData {
  solBalance: number;
  tokens: RawTokenBalance[];
  recentActivity: WalletActivity[];
  scanMode: 'full-rpc' | 'ata-core';
}

export async function fetchWalletOnchainData(
  address: string,
  rpcUrl: string,
): Promise<RawWalletOnchainData> {
  const clean = address.trim();
  const [balRes, sigsRes] = await Promise.all([
    rpcCall<{ value: number }>(rpcUrl, 'getBalance', [clean]),
    rpcCall<Array<{ signature: string; blockTime?: number | null; err?: unknown; memo?: string | null }>>(
      rpcUrl,
      'getSignaturesForAddress',
      [clean, { limit: 6 }],
    ).catch(() => []),
  ]);

  const solBalance = (balRes?.value ?? 0) / 1_000_000_000;
  const recentActivity: WalletActivity[] = (sigsRes ?? []).map((s) => ({
    signature: s.signature,
    blockTime: s.blockTime ?? null,
    status: s.err ? 'failed' : 'confirmed',
    memo: s.memo ?? null,
  }));

  // If user configured a custom indexed RPC, try full SPL scan first
  if (rpcUrl.trim() && rpcUrl.trim() !== DEFAULT_SOLANA_RPC) {
    try {
      const full = await rpcCall<{ value: Array<{ account: ParsedAccountValue }> }>(
        rpcUrl,
        'getTokenAccountsByOwner',
        [clean, { programId: TOKEN_PROGRAM_ID.toBase58() }, { encoding: 'jsonParsed' }],
      );
      const tokens: RawTokenBalance[] = [];
      for (const item of full?.value ?? []) {
        const info = item.account?.data?.parsed?.info;
        const amt = info?.tokenAmount?.uiAmount ?? 0;
        if (info?.mint && amt > 0) {
          tokens.push({ mint: info.mint, balance: amt, decimals: info.tokenAmount?.decimals ?? 0 });
        }
      }
      return { solBalance, tokens, recentActivity, scanMode: 'full-rpc' };
    } catch {
      // Fall back smoothly to deterministic ATA lookup
    }
  }

  // Deterministic ATA batch lookup via getMultipleAccounts in chunks of 8
  // (public CORS Solana RPCs cap getMultipleAccounts at 10 accounts per request).
  const atas = CORE_SOLANA_TOKENS.map((t) => ({
    mint: t.mint,
    ata: deriveAssociatedTokenAddress(clean, t.mint),
  }));
  const CHUNK_SIZE = 8;
  const chunks: Array<typeof atas> = [];
  for (let i = 0; i < atas.length; i += CHUNK_SIZE) {
    chunks.push(atas.slice(i, i + CHUNK_SIZE));
  }

  const chunkResults = await Promise.all(
    chunks.map((chunk) =>
      rpcCall<{ value: Array<ParsedAccountValue | null> }>(rpcUrl, 'getMultipleAccounts', [
        chunk.map((c) => c.ata),
        { encoding: 'jsonParsed' },
      ])
        .then((res) => ({ chunk, values: res?.value ?? [] }))
        .catch(() => ({ chunk, values: [] as Array<ParsedAccountValue | null> })),
    ),
  );

  const tokens: RawTokenBalance[] = [];
  for (const { chunk, values } of chunkResults) {
    values.forEach((acct, idx) => {
      const info = acct?.data?.parsed?.info;
      const amt = info?.tokenAmount?.uiAmount ?? 0;
      if (amt > 0) {
        tokens.push({
          mint: info?.mint ?? chunk[idx].mint,
          balance: amt,
          decimals: info?.tokenAmount?.decimals ?? 0,
        });
      }
    });
  }

  return { solBalance, tokens, recentActivity, scanMode: 'ata-core' };
}

interface InjectedSolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  connect: () => Promise<{ publicKey?: { toString: () => string } }>;
  publicKey?: { toString: () => string };
}

export async function connectBrowserSolanaWallet(): Promise<{ address: string; providerName: string }> {
  const win = window as unknown as {
    phantom?: { solana?: InjectedSolanaProvider };
    solflare?: InjectedSolanaProvider;
    solana?: InjectedSolanaProvider;
  };
  const provider = win.phantom?.solana ?? win.solflare ?? win.solana;
  if (!provider || typeof provider.connect !== 'function') {
    throw new Error('No Solana wallet extension found (install Phantom or Solflare, or paste any address to inspect without a wallet).');
  }
  const resp = await provider.connect();
  const pk = resp?.publicKey?.toString() ?? provider.publicKey?.toString();
  if (!pk) {
    throw new Error('Wallet connection did not return a public key.');
  }
  const providerName = provider.isPhantom ? 'Phantom' : provider.isSolflare ? 'Solflare' : 'Solana Wallet';
  return { address: pk, providerName };
}
