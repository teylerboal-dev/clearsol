import type { AppSettings, CoinGeckoTokenData, SolMarketData, TrendingToken } from './types';
import { CORE_SOLANA_TOKENS } from './solana';

const CORE_BY_MINT = new Map(CORE_SOLANA_TOKENS.map((t) => [t.mint, t]));

const CG_PUBLIC_BASE = 'https://api.coingecko.com/api/v3';
const CG_PRO_BASE = 'https://pro-api.coingecko.com/api/v3';
const GT_PUBLIC_BASE = 'https://api.geckoterminal.com/api/v2';

const CACHE_TTL_MS = 45_000;
const cache = new Map<string, { expires: number; data: unknown }>();

async function cachedJson<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) {
    return hit.data as T;
  }
  const data = await fetcher();
  cache.set(key, { expires: Date.now() + CACHE_TTL_MS, data });
  return data;
}

function getProKey(settings?: AppSettings): string {
  const runtime = settings?.coingeckoProKey?.trim();
  if (runtime) return runtime;
  const envKey = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_COINGECKO_PRO_API_KEY?.trim();
  return envKey || '';
}

async function fetchCgJson<T>(path: string, settings?: AppSettings): Promise<{ data: T; source: 'coingecko-pro' | 'coingecko-public' }> {
  const proKey = getProKey(settings);
  if (proKey) {
    const res = await fetch(`${CG_PRO_BASE}${path}`, {
      headers: { accept: 'application/json', 'x-cg-pro-api-key': proKey },
    });
    if (res.ok) {
      return { data: (await res.json()) as T, source: 'coingecko-pro' };
    }
  }
  const res = await fetch(`${CG_PUBLIC_BASE}${path}`, {
    headers: { accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`CoinGecko API returned HTTP ${res.status}`);
  }
  return { data: (await res.json()) as T, source: 'coingecko-public' };
}

async function fetchOnchainJson<T>(
  path: string,
  settings?: AppSettings,
): Promise<{ data: T; source: 'coingecko-pro' | 'coingecko-public' }> {
  const proKey = getProKey(settings);
  if (proKey) {
    const res = await fetch(`${CG_PRO_BASE}/onchain${path}`, {
      headers: { accept: 'application/json', 'x-cg-pro-api-key': proKey },
    });
    if (res.ok) {
      return { data: (await res.json()) as T, source: 'coingecko-pro' };
    }
  }
  const res = await fetch(`${GT_PUBLIC_BASE}${path}`, {
    headers: { accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`CoinGecko Onchain API returned HTTP ${res.status}`);
  }
  return { data: (await res.json()) as T, source: 'coingecko-public' };
}

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function parseHoneypotFlag(raw: unknown): boolean {
  if (raw === true) return true;
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase();
    return normalized === 'yes' || normalized === 'true';
  }
  return false;
}

export async function fetchSolMarket(settings?: AppSettings): Promise<SolMarketData> {
  const key = `sol-market:${getProKey(settings) ? 'pro' : 'pub'}`;
  return cachedJson(key, async () => {
    const { data, source } = await fetchCgJson<{
      solana?: { usd?: number; usd_24h_change?: number; usd_market_cap?: number };
    }>('/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true&include_market_cap=true', settings);
    return {
      priceUsd: data.solana?.usd ?? 0,
      change24h: toNum(data.solana?.usd_24h_change),
      marketCapUsd: toNum(data.solana?.usd_market_cap),
      source,
    };
  });
}

interface GtTokenResp {
  data?: {
    attributes?: {
      address?: string;
      name?: string;
      symbol?: string;
      decimals?: number;
      image_url?: string | null;
      price_usd?: string | null;
      fdv_usd?: string | null;
      market_cap_usd?: string | null;
      total_reserve_in_usd?: string | null;
      volume_usd?: { h24?: string | null };
      coingecko_coin_id?: string | null;
    };
  };
}

interface GtInfoResp {
  data?: {
    attributes?: {
      name?: string;
      symbol?: string;
      image_url?: string | null;
      coingecko_coin_id?: string | null;
      gt_score?: number | null;
      gt_verified?: boolean;
      is_honeypot?: boolean | string | null;
      websites?: string[];
      description?: string | null;
      holders?: { count?: number; distribution_percentage?: { top_10?: string } };
    };
  };
}

interface GtPoolsResp {
  data?: Array<{
    attributes?: {
      name?: string;
      reserve_in_usd?: string | null;
      price_change_percentage?: { h24?: string | null };
      volume_usd?: { h24?: string | null };
      transactions?: { h24?: { buys?: number; sells?: number } };
    };
    relationships?: {
      dex?: { data?: { id?: string } };
    };
  }>;
}

export async function fetchTokenCoinGeckoData(
  mint: string,
  settings?: AppSettings,
): Promise<CoinGeckoTokenData> {
  const clean = mint.trim();
  const key = `token:${clean}:${getProKey(settings) ? 'pro' : 'pub'}`;
  return cachedJson(key, async () => {
    const [tokenRes, infoRes, poolsRes] = await Promise.all([
      fetchOnchainJson<GtTokenResp>(`/networks/solana/tokens/${clean}`, settings).catch(() => null),
      fetchOnchainJson<GtInfoResp>(`/networks/solana/tokens/${clean}/info`, settings).catch(() => null),
      fetchOnchainJson<GtPoolsResp>(`/networks/solana/tokens/${clean}/pools?page=1`, settings).catch(() => null),
    ]);

    const tAttr = tokenRes?.data?.data?.attributes;
    const iAttr = infoRes?.data?.data?.attributes;
    const topPool = poolsRes?.data?.data?.[0];
    const pAttr = topPool?.attributes;

    const liquidityFromToken = toNum(tAttr?.total_reserve_in_usd);
    const liquidityFromPool = toNum(pAttr?.reserve_in_usd);
    const liquidityUsd = liquidityFromToken !== null && liquidityFromToken > 0
      ? liquidityFromToken
      : liquidityFromPool;

    const volFromToken = toNum(tAttr?.volume_usd?.h24);
    const volFromPool = toNum(pAttr?.volume_usd?.h24);
    const volume24hUsd = volFromToken !== null && volFromToken > 0 ? volFromToken : volFromPool;

    const rawDex = topPool?.relationships?.dex?.data?.id ?? null;
    const topPoolDex = rawDex ? rawDex.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : null;

    return {
      address: clean,
      name: tAttr?.name || iAttr?.name || 'Unknown Solana Token',
      symbol: tAttr?.symbol || iAttr?.symbol || 'UNKNOWN',
      decimals: tAttr?.decimals ?? 0,
      imageUrl: tAttr?.image_url || iAttr?.image_url || null,
      priceUsd: toNum(tAttr?.price_usd),
      change24h: toNum(pAttr?.price_change_percentage?.h24),
      liquidityUsd,
      volume24hUsd,
      fdvUsd: toNum(tAttr?.fdv_usd),
      marketCapUsd: toNum(tAttr?.market_cap_usd),
      gtScore: toNum(iAttr?.gt_score),
      gtVerified: Boolean(iAttr?.gt_verified),
      coingeckoCoinId: tAttr?.coingecko_coin_id || iAttr?.coingecko_coin_id || null,
      isHoneypot: parseHoneypotFlag(iAttr?.is_honeypot),
      holdersCount: toNum(iAttr?.holders?.count),
      top10HoldersPct: toNum(iAttr?.holders?.distribution_percentage?.top_10),
      topPoolName: pAttr?.name ?? null,
      topPoolDex,
      txns24hBuys: toNum(pAttr?.transactions?.h24?.buys),
      txns24hSells: toNum(pAttr?.transactions?.h24?.sells),
      website: iAttr?.websites?.[0] ?? null,
      description: iAttr?.description ?? null,
      source: tokenRes?.source ?? infoRes?.source ?? 'coingecko-public',
    };
  });
}

export interface MultiTokenPriceEntry {
  mint: string;
  name: string;
  symbol: string;
  priceUsd: number | null;
  imageUrl: string | null;
  coingeckoCoinId: string | null;
  liquidityUsd: number | null;
}

export async function fetchMultiTokenPrices(
  mints: string[],
  settings?: AppSettings,
): Promise<Map<string, MultiTokenPriceEntry>> {
  const unique = [...new Set(mints.filter(Boolean))].slice(0, 30);
  const out = new Map<string, MultiTokenPriceEntry>();
  if (unique.length === 0) return out;

  // 1. Price known major Solana tokens in one CoinGecko /simple/price call (avoids GeckoTerminal burst 429s)
  const knownMints = unique.filter((m) => CORE_BY_MINT.has(m));
  const unknownMints = unique.filter((m) => !CORE_BY_MINT.has(m));

  if (knownMints.length > 0) {
    const cgIds = [...new Set(knownMints.map((m) => CORE_BY_MINT.get(m)!.coingeckoId))];
    const cgKey = `cg-simple-multi:${cgIds.sort().join(',')}:${getProKey(settings) ? 'pro' : 'pub'}`;
    try {
      const prices = await cachedJson(cgKey, async () => {
        const { data } = await fetchCgJson<Record<string, { usd?: number }>>(
          `/simple/price?ids=${encodeURIComponent(cgIds.join(','))}&vs_currencies=usd`,
          settings,
        );
        return data;
      });
      for (const mint of knownMints) {
        const meta = CORE_BY_MINT.get(mint)!;
        const priceUsd = toNum(prices?.[meta.coingeckoId]?.usd);
        out.set(mint, {
          mint,
          name: meta.name,
          symbol: meta.symbol,
          priceUsd,
          imageUrl: meta.imageUrl ?? null,
          coingeckoCoinId: meta.coingeckoId,
          liquidityUsd: 1_000_000,
        });
      }
    } catch {
      // Fall through to onchain multi lookup if simple/price fails
      unknownMints.push(...knownMints);
    }
  }

  // 2. Query CoinGecko Onchain /tokens/multi for any remaining long-tail mints
  const remaining = [...new Set(unknownMints)];
  if (remaining.length > 0) {
    const key = `multi:${remaining.sort().join(',')}:${getProKey(settings) ? 'pro' : 'pub'}`;
    try {
      const list = await cachedJson(key, async () => {
        const { data } = await fetchOnchainJson<{
          data?: Array<{
            attributes?: {
              address?: string;
              name?: string;
              symbol?: string;
              price_usd?: string | null;
              image_url?: string | null;
              coingecko_coin_id?: string | null;
              total_reserve_in_usd?: string | null;
            };
          }>;
        }>(`/networks/solana/tokens/multi/${remaining.join(',')}`, settings);
        return data?.data ?? [];
      });

      for (const item of list) {
        const a = item.attributes;
        if (!a?.address) continue;
        out.set(a.address, {
          mint: a.address,
          name: a.name || 'Unknown Token',
          symbol: a.symbol || '???',
          priceUsd: toNum(a.price_usd),
          imageUrl: a.image_url || null,
          coingeckoCoinId: a.coingecko_coin_id || null,
          liquidityUsd: toNum(a.total_reserve_in_usd),
        });
      }
    } catch {
      // Graceful fallback — keep any prices already resolved
    }
  }
  return out;
}

const SKIP_TRENDING_MINTS = new Set([
  'So11111111111111111111111111111111111111112',
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
]);

export async function fetchTrendingSolanaTokens(settings?: AppSettings): Promise<TrendingToken[]> {
  const key = `trending:${getProKey(settings) ? 'pro' : 'pub'}`;
  return cachedJson(key, async () => {
    const { data } = await fetchOnchainJson<{
      data?: Array<{
        attributes?: {
          name?: string;
          base_token_price_usd?: string | null;
          price_change_percentage?: { h24?: string | null };
          reserve_in_usd?: string | null;
        };
        relationships?: {
          base_token?: { data?: { id?: string } };
        };
      }>;
      included?: Array<{
        id?: string;
        type?: string;
        attributes?: { address?: string; symbol?: string; name?: string; image_url?: string | null };
      }>;
    }>('/networks/solana/trending_pools?include=base_token&page=1', settings);

    const tokenMap = new Map<string, { address: string; symbol: string; name: string; imageUrl: string | null }>();
    for (const inc of data?.included ?? []) {
      if (inc.type === 'token' && inc.id && inc.attributes?.address) {
        tokenMap.set(inc.id, {
          address: inc.attributes.address,
          symbol: inc.attributes.symbol || 'TOKEN',
          name: inc.attributes.name || inc.attributes.symbol || 'Solana Token',
          imageUrl: inc.attributes.image_url || null,
        });
      }
    }

    const seen = new Set<string>();
    const results: TrendingToken[] = [];
    for (const pool of data?.data ?? []) {
      const baseId = pool.relationships?.base_token?.data?.id;
      if (!baseId) continue;
      const meta = tokenMap.get(baseId);
      const mint = meta?.address || baseId.replace(/^solana_/, '');
      if (!mint || SKIP_TRENDING_MINTS.has(mint) || seen.has(mint)) continue;
      seen.add(mint);
      const rawSymbol = meta?.symbol || (pool.attributes?.name?.split('/')[0]?.trim() ?? 'TOKEN');
      results.push({
        mint,
        symbol: rawSymbol,
        name: meta?.name || rawSymbol,
        priceUsd: toNum(pool.attributes?.base_token_price_usd),
        change24h: toNum(pool.attributes?.price_change_percentage?.h24),
        liquidityUsd: toNum(pool.attributes?.reserve_in_usd),
        imageUrl: meta?.imageUrl ?? null,
      });
      if (results.length >= 5) break;
    }
    return results;
  });
}
