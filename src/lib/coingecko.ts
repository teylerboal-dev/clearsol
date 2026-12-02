import type {
  AppSettings,
  ChartTimeframe,
  CoinGeckoTokenData,
  DiscoveryToken,
  OhlcvPoint,
  SearchSuggestion,
  SolMarketData,
} from './types';
import { CORE_SOLANA_TOKENS } from './solana';

const CORE_BY_MINT = new Map(CORE_SOLANA_TOKENS.map((t) => [t.mint, t]));

const CG_PUBLIC_BASE = 'https://api.coingecko.com/api/v3';
const CG_PRO_BASE = 'https://pro-api.coingecko.com/api/v3';
const GT_PUBLIC_BASE = 'https://api.geckoterminal.com/api/v2';

const CACHE_TTL_MS = 60_000;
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
  const envKey = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_COINGECKO_PRO_API_KEY?.trim();
  return envKey || '';
}

async function fetchCgJson<T>(
  path: string,
  settings?: AppSettings,
): Promise<{ data: T; source: 'coingecko-pro' | 'coingecko-public' }> {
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

// Pace public GeckoTerminal calls gently so rapid UI interactions stay well inside free-tier limits
let gtLastCallAt = 0;
async function pacePublicOnchain(): Promise<void> {
  const now = Date.now();
  const wait = Math.max(0, gtLastCallAt + 420 - now);
  gtLastCallAt = now + wait;
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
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
  await pacePublicOnchain();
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

function formatDexName(rawDex: string | null | undefined): string | null {
  if (!rawDex) return null;
  return rawDex
    .replace(/_/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function fetchSolMarket(settings?: AppSettings): Promise<SolMarketData> {
  const key = `sol-market:${getProKey(settings) ? 'pro' : 'pub'}`;
  return cachedJson(key, async () => {
    const { data, source } = await fetchCgJson<{
      solana?: { usd?: number; usd_24h_change?: number; usd_market_cap?: number };
    }>(
      '/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true&include_market_cap=true',
      settings,
    );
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
  included?: Array<{
    id?: string;
    type?: string;
    attributes?: {
      address?: string;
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

interface CgContractResp {
  id?: string;
  symbol?: string;
  name?: string;
  image?: { large?: string; small?: string };
  links?: { homepage?: string[] };
  description?: { en?: string };
  market_data?: {
    current_price?: { usd?: number };
    price_change_percentage_24h?: number;
    market_cap?: { usd?: number };
    fully_diluted_valuation?: { usd?: number };
    total_volume?: { usd?: number };
  };
}

export async function fetchTokenCoinGeckoData(
  mint: string,
  settings?: AppSettings,
): Promise<CoinGeckoTokenData> {
  const clean = mint.trim();
  const key = `token:${clean}:${getProKey(settings) ? 'pro' : 'pub'}`;
  return cachedJson(key, async () => {
    const tokenRes = await fetchOnchainJson<GtTokenResp>(
      `/networks/solana/tokens/${clean}?include=top_pools`,
      settings,
    ).catch(() => null);

    // Only call /info if main token call succeeded (avoids cascading 429s)
    const infoRes = tokenRes
      ? await fetchOnchainJson<GtInfoResp>(`/networks/solana/tokens/${clean}/info`, settings).catch(
          () => null,
        )
      : null;

    // If GeckoTerminal rate-limited or missed, seamlessly fall back to CoinGecko Core /coins/solana/contract/{mint}
    const cgFallback =
      !tokenRes?.data?.data?.attributes
        ? await fetchCgJson<CgContractResp>(
            `/coins/solana/contract/${clean}?localization=false&tickers=false&community_data=false&developer_data=false`,
            settings,
          ).catch(() => null)
        : null;

    const tAttr = tokenRes?.data?.data?.attributes;
    const iAttr = infoRes?.data?.data?.attributes;
    const cgData = cgFallback?.data;
    const topPool = tokenRes?.data?.included?.find((inc) => inc.type === 'pool');
    const pAttr = topPool?.attributes;

    const cgVol = toNum(cgData?.market_data?.total_volume?.usd);
    const liquidityFromToken = toNum(tAttr?.total_reserve_in_usd);
    const liquidityFromPool = toNum(pAttr?.reserve_in_usd);
    // When falling back to CoinGecko Core (listed token), conservative liquidity proxy if DEX reserve unavailable
    const liquidityUsd =
      liquidityFromToken !== null && liquidityFromToken > 0
        ? liquidityFromToken
        : liquidityFromPool ?? (cgVol !== null && cgVol > 0 ? Math.max(cgVol * 0.25, 300_000) : null);

    const volFromToken = toNum(tAttr?.volume_usd?.h24);
    const volFromPool = toNum(pAttr?.volume_usd?.h24);
    const volume24hUsd =
      volFromToken !== null && volFromToken > 0 ? volFromToken : volFromPool ?? cgVol;

    const topPoolAddress =
      pAttr?.address || (topPool?.id ? topPool.id.replace(/^solana_/, '') : null);

    const known = CORE_BY_MINT.get(clean);

    return {
      address: clean,
      name: tAttr?.name || iAttr?.name || cgData?.name || known?.name || 'Unknown Solana Token',
      symbol: (
        tAttr?.symbol ||
        iAttr?.symbol ||
        cgData?.symbol ||
        known?.symbol ||
        'UNKNOWN'
      ).toUpperCase(),
      decimals: tAttr?.decimals ?? 0,
      imageUrl:
        tAttr?.image_url ||
        iAttr?.image_url ||
        cgData?.image?.small ||
        known?.imageUrl ||
        null,
      priceUsd: toNum(tAttr?.price_usd) ?? toNum(cgData?.market_data?.current_price?.usd),
      change24h:
        toNum(pAttr?.price_change_percentage?.h24) ??
        toNum(cgData?.market_data?.price_change_percentage_24h),
      liquidityUsd,
      volume24hUsd,
      fdvUsd: toNum(tAttr?.fdv_usd) ?? toNum(cgData?.market_data?.fully_diluted_valuation?.usd),
      marketCapUsd: toNum(tAttr?.market_cap_usd) ?? toNum(cgData?.market_data?.market_cap?.usd),
      gtScore: toNum(iAttr?.gt_score),
      gtVerified: Boolean(iAttr?.gt_verified || cgData?.id || known?.coingeckoId),
      coingeckoCoinId:
        tAttr?.coingecko_coin_id ||
        iAttr?.coingecko_coin_id ||
        cgData?.id ||
        known?.coingeckoId ||
        null,
      isHoneypot: parseHoneypotFlag(iAttr?.is_honeypot),
      holdersCount: toNum(iAttr?.holders?.count),
      top10HoldersPct: toNum(iAttr?.holders?.distribution_percentage?.top_10),
      topPoolAddress,
      topPoolName: pAttr?.name ?? null,
      topPoolDex: formatDexName(topPool?.relationships?.dex?.data?.id),
      topPoolLiquidityUsd: liquidityFromPool ?? liquidityUsd,
      txns24hBuys: toNum(pAttr?.transactions?.h24?.buys),
      txns24hSells: toNum(pAttr?.transactions?.h24?.sells),
      website: iAttr?.websites?.[0] ?? cgData?.links?.homepage?.[0] ?? null,
      description: iAttr?.description ?? cgData?.description?.en ?? null,
      source: tokenRes?.source ?? cgFallback?.source ?? 'coingecko-public',
    };
  });
}

export async function fetchPoolOhlcv(
  poolAddress: string,
  timeframe: ChartTimeframe,
  settings?: AppSettings,
  coingeckoCoinId?: string | null,
): Promise<OhlcvPoint[]> {
  const clean = poolAddress.trim();
  const key = `ohlcv:${clean || coingeckoCoinId || ''}:${timeframe}:${getProKey(settings) ? 'pro' : 'pub'}`;
  return cachedJson(key, async () => {
    // Prefer CoinGecko Core /market_chart for listed tokens (higher browser reliability & zero GeckoTerminal 429 contention)
    if (coingeckoCoinId) {
      try {
        const days = timeframe === '24h' ? '1' : timeframe === '7d' ? '7' : '30';
        const { data } = await fetchCgJson<{ prices?: Array<[number, number]> }>(
          `/coins/${encodeURIComponent(coingeckoCoinId)}/market_chart?vs_currency=usd&days=${days}`,
          settings,
        );
        const pts = (data?.prices ?? [])
          .map(([tsMs, price]) => ({
            timestamp: Math.floor(tsMs / 1000),
            open: price,
            high: price,
            low: price,
            close: price,
            volume: 0,
          }))
          .filter((p) => Number.isFinite(p.close) && p.close > 0);
        if (pts.length >= 2) return pts;
      } catch {
        // Fall through to GeckoTerminal Onchain pool OHLCV
      }
    }

    if (clean) {
      const path =
        timeframe === '24h'
          ? `/networks/solana/pools/${clean}/ohlcv/hour?aggregate=1&limit=24`
          : timeframe === '7d'
            ? `/networks/solana/pools/${clean}/ohlcv/hour?aggregate=4&limit=42`
            : `/networks/solana/pools/${clean}/ohlcv/day?aggregate=1&limit=30`;
      const { data } = await fetchOnchainJson<{
        data?: {
          attributes?: {
            ohlcv_list?: Array<[number, number, number, number, number, number]>;
          };
        };
      }>(path, settings);

      const rows = data?.data?.attributes?.ohlcv_list ?? [];
      return rows
        .map(([ts, open, high, low, close, volume]) => ({
          timestamp: ts,
          open,
          high,
          low,
          close,
          volume,
        }))
        .filter((p) => Number.isFinite(p.close) && p.close > 0)
        .sort((a, b) => a.timestamp - b.timestamp);
    }
    return [];
  });
}

export async function searchSolanaTokens(
  query: string,
  settings?: AppSettings,
): Promise<SearchSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const lower = q.toLowerCase();

  // Instant local matches from well-known Solana tokens so typing "bonk", "usdc", "jup" feels instantaneous
  const localMatches: SearchSuggestion[] = CORE_SOLANA_TOKENS.filter(
    (t) =>
      t.symbol.toLowerCase().includes(lower) ||
      t.name.toLowerCase().includes(lower),
  ).map((t) => ({
    mint: t.mint,
    symbol: t.symbol,
    name: t.name,
    priceUsd: null,
    change24h: null,
    liquidityUsd: null,
    imageUrl: t.imageUrl ?? null,
  }));

  const key = `search:${lower}:${getProKey(settings) ? 'pro' : 'pub'}`;
  try {
    const remote = await cachedJson(key, async () => {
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
      }>(`/search/pools?query=${encodeURIComponent(q)}&network=solana&include=base_token&page=1`, settings);

      const tokenMap = new Map<
        string,
        { address: string; symbol: string; name: string; imageUrl: string | null }
      >();
      for (const inc of data?.included ?? []) {
        if (inc.type === 'token' && inc.id && inc.attributes?.address) {
          tokenMap.set(inc.id, {
            address: inc.attributes.address,
            symbol: (inc.attributes.symbol || 'TOKEN').toUpperCase(),
            name: inc.attributes.name || inc.attributes.symbol || 'Solana Token',
            imageUrl: inc.attributes.image_url || null,
          });
        }
      }

      const seen = new Set<string>();
      const out: SearchSuggestion[] = [];
      for (const pool of data?.data ?? []) {
        const baseId = pool.relationships?.base_token?.data?.id;
        if (!baseId) continue;
        const meta = tokenMap.get(baseId);
        const mint = meta?.address || baseId.replace(/^solana_/, '');
        if (!mint || seen.has(mint)) continue;
        seen.add(mint);
        const fallbackSym = (pool.attributes?.name?.split('/')[0]?.trim() || 'TOKEN').toUpperCase();
        out.push({
          mint,
          symbol: meta?.symbol || fallbackSym,
          name: meta?.name || fallbackSym,
          priceUsd: toNum(pool.attributes?.base_token_price_usd),
          change24h: toNum(pool.attributes?.price_change_percentage?.h24),
          liquidityUsd: toNum(pool.attributes?.reserve_in_usd),
          imageUrl: meta?.imageUrl ?? CORE_BY_MINT.get(mint)?.imageUrl ?? null,
        });
        if (out.length >= 6) break;
      }
      return out;
    });

    // Merge remote (with live prices/liquidity) first, append any local matches not already present
    const merged = new Map<string, SearchSuggestion>();
    for (const r of remote) merged.set(r.mint, r);
    for (const l of localMatches) {
      if (!merged.has(l.mint)) merged.set(l.mint, l);
    }
    return [...merged.values()].slice(0, 6);
  } catch {
    return localMatches.slice(0, 6);
  }
}

export interface MultiTokenPriceEntry {
  mint: string;
  name: string;
  symbol: string;
  priceUsd: number | null;
  change24h: number | null;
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

  const knownMints = unique.filter((m) => CORE_BY_MINT.has(m));
  const unknownMints = unique.filter((m) => !CORE_BY_MINT.has(m));

  if (knownMints.length > 0) {
    const cgIds = [...new Set(knownMints.map((m) => CORE_BY_MINT.get(m)!.coingeckoId))];
    const cgKey = `cg-simple-multi:${cgIds.sort().join(',')}:${getProKey(settings) ? 'pro' : 'pub'}`;
    try {
      const prices = await cachedJson(cgKey, async () => {
        const { data } = await fetchCgJson<
          Record<string, { usd?: number; usd_24h_change?: number }>
        >(
          `/simple/price?ids=${encodeURIComponent(cgIds.join(','))}&vs_currencies=usd&include_24hr_change=true`,
          settings,
        );
        return data;
      });
      for (const mint of knownMints) {
        const meta = CORE_BY_MINT.get(mint)!;
        const entry = prices?.[meta.coingeckoId];
        out.set(mint, {
          mint,
          name: meta.name,
          symbol: meta.symbol,
          priceUsd: toNum(entry?.usd),
          change24h: toNum(entry?.usd_24h_change),
          imageUrl: meta.imageUrl ?? null,
          coingeckoCoinId: meta.coingeckoId,
          liquidityUsd: 1_000_000,
        });
      }
    } catch {
      unknownMints.push(...knownMints);
    }
  }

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
          symbol: (a.symbol || '???').toUpperCase(),
          priceUsd: toNum(a.price_usd),
          change24h: null,
          imageUrl: a.image_url || null,
          coingeckoCoinId: a.coingecko_coin_id || null,
          liquidityUsd: toNum(a.total_reserve_in_usd),
        });
      }
    } catch {
      // Preserve prices already resolved
    }
  }
  return out;
}

const SKIP_DISCOVERY_MINTS = new Set([
  'So11111111111111111111111111111111111111112',
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
]);

async function fetchPoolFeed(
  endpoint: '/networks/solana/trending_pools?include=base_token&page=1' | '/networks/solana/new_pools?include=base_token&page=1',
  cacheTag: string,
  settings?: AppSettings,
): Promise<DiscoveryToken[]> {
  const key = `${cacheTag}:${getProKey(settings) ? 'pro' : 'pub'}`;
  return cachedJson(key, async () => {
    const { data } = await fetchOnchainJson<{
      data?: Array<{
        attributes?: {
          name?: string;
          base_token_price_usd?: string | null;
          price_change_percentage?: { h24?: string | null };
          reserve_in_usd?: string | null;
          volume_usd?: { h24?: string | null };
          pool_created_at?: string | null;
        };
        relationships?: {
          base_token?: { data?: { id?: string } };
          dex?: { data?: { id?: string } };
        };
      }>;
      included?: Array<{
        id?: string;
        type?: string;
        attributes?: { address?: string; symbol?: string; name?: string; image_url?: string | null };
      }>;
    }>(endpoint, settings);

    const tokenMap = new Map<
      string,
      { address: string; symbol: string; name: string; imageUrl: string | null }
    >();
    for (const inc of data?.included ?? []) {
      if (inc.type === 'token' && inc.id && inc.attributes?.address) {
        tokenMap.set(inc.id, {
          address: inc.attributes.address,
          symbol: (inc.attributes.symbol || 'TOKEN').toUpperCase(),
          name: inc.attributes.name || inc.attributes.symbol || 'Solana Token',
          imageUrl: inc.attributes.image_url || null,
        });
      }
    }

    const seen = new Set<string>();
    const results: DiscoveryToken[] = [];
    for (const pool of data?.data ?? []) {
      const baseId = pool.relationships?.base_token?.data?.id;
      if (!baseId) continue;
      const meta = tokenMap.get(baseId);
      const mint = meta?.address || baseId.replace(/^solana_/, '');
      if (!mint || SKIP_DISCOVERY_MINTS.has(mint) || seen.has(mint)) continue;
      seen.add(mint);
      const rawSymbol = (
        meta?.symbol ||
        pool.attributes?.name?.split('/')[0]?.trim() ||
        'TOKEN'
      ).toUpperCase();
      results.push({
        mint,
        symbol: rawSymbol,
        name: meta?.name || rawSymbol,
        priceUsd: toNum(pool.attributes?.base_token_price_usd),
        change24h: toNum(pool.attributes?.price_change_percentage?.h24),
        liquidityUsd: toNum(pool.attributes?.reserve_in_usd),
        volume24hUsd: toNum(pool.attributes?.volume_usd?.h24),
        dex: formatDexName(pool.relationships?.dex?.data?.id),
        poolCreatedAt: pool.attributes?.pool_created_at ?? null,
        imageUrl: meta?.imageUrl ?? null,
      });
      if (results.length >= 6) break;
    }
    return results;
  });
}

export function fetchTrendingSolanaTokens(settings?: AppSettings): Promise<DiscoveryToken[]> {
  return fetchPoolFeed(
    '/networks/solana/trending_pools?include=base_token&page=1',
    'trending',
    settings,
  );
}

export function fetchNewSolanaPools(settings?: AppSettings): Promise<DiscoveryToken[]> {
  return fetchPoolFeed(
    '/networks/solana/new_pools?include=base_token&page=1',
    'new-pools',
    settings,
  );
}
