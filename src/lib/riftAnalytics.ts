export interface PoolCohortRow {
  address: string;
  name: string;
  dex: string;
  cohort: "new" | "trending" | "top";
  priceUsd: number;
  change24hPct: number;
  liquidityUsd: number;
  volume24hUsd: number;
  buys24h: number;
  sells24h: number;
  buyRatioPct: number;
  ageHours: number | null;
  volToLiq: number;
}

export interface LiquidityTierBucket {
  label: string;
  newCount: number;
  newPct: number;
  trendingCount: number;
  trendingPct: number;
}

export interface DexShareRow {
  dex: string;
  volume24hUsd: number;
  volumeSharePct: number;
  poolCount: number;
  avgLiquidityUsd: number;
}

export interface RiftObservatoryReport {
  generatedAt: string;
  dataTier: "analyst" | "demo" | "public";
  majors: {
    solUsd: number;
    solChange24h: number;
    btcUsd: number;
    btcChange24h: number;
  };
  headlineMetrics: {
    sampledPoolsCount: number;
    newPoolsSampled: number;
    survivalAbove10kPct: number;
    survivalAbove50kPct: number;
    survivalAbove250kPct: number;
    medianNewLiquidityUsd: number;
    medianTrendingLiquidityUsd: number;
    totalSampledVolume24hUsd: number;
    newPoolAvgBuyRatioPct: number;
    trendingPositive24hPct: number;
  };
  liquidityTiers: LiquidityTierBucket[];
  dexShares: DexShareRow[];
  insights: string[];
  xThread: string[];
  newPools: PoolCohortRow[];
  trendingPools: PoolCohortRow[];
  topPools: PoolCohortRow[];
}

function getApiConfig(): {
  tier: "analyst" | "demo" | "public";
  onchainBase: string;
  v3Base: string;
  headers: Record<string, string>;
} {
  const proKey = process.env.COINGECKO_PRO_API_KEY?.trim();
  const demoKey = process.env.COINGECKO_DEMO_API_KEY?.trim();
  if (proKey) {
    return {
      tier: "analyst",
      onchainBase: "https://pro-api.coingecko.com/api/v3/onchain",
      v3Base: "https://pro-api.coingecko.com/api/v3",
      headers: { "x-cg-pro-api-key": proKey, Accept: "application/json" },
    };
  }
  if (demoKey) {
    return {
      tier: "demo",
      onchainBase: "https://api.coingecko.com/api/v3/onchain",
      v3Base: "https://api.coingecko.com/api/v3",
      headers: { "x-cg-demo-api-key": demoKey, Accept: "application/json" },
    };
  }
  return {
    tier: "public",
    onchainBase: "https://api.geckoterminal.com/api/v2",
    v3Base: "https://api.coingecko.com/api/v3",
    headers: { Accept: "application/json" },
  };
}

async function fetchJson<T>(url: string, headers: Record<string, string>, revalidate = 60): Promise<T | null> {
  try {
    const res = await fetch(url, { headers, next: { revalidate } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function toNum(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function formatDex(id: string): string {
  const k = id.toLowerCase();
  if (k.includes("pump")) return "PumpSwap";
  if (k.includes("meteora")) return "Meteora";
  if (k.includes("orca")) return "Orca";
  if (k.includes("raydium-clmm")) return "Raydium CLMM";
  if (k.includes("raydium")) return "Raydium AMM";
  return id.replace(/[-_]/g, " ");
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function fmtCompact(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "$0";
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

function mapCohort(items: any[], cohort: "new" | "trending" | "top"): PoolCohortRow[] {
  if (!Array.isArray(items)) return [];
  const rows: PoolCohortRow[] = [];
  const now = Date.now();

  for (const item of items) {
    const a = item?.attributes;
    if (!a?.address) continue;
    const dexId = item?.relationships?.dex?.data?.id || "Solana DEX";
    const liq = toNum(a.reserve_in_usd);
    const vol = toNum(a.volume_usd?.h24);
    const tx24 = a.transactions?.h24 || {};
    const buys = Number(tx24.buys || 0);
    const sells = Number(tx24.sells || 0);
    const totalTx = buys + sells;
    const createdMs = a.pool_created_at ? new Date(a.pool_created_at).getTime() : NaN;
    const ageHours = Number.isFinite(createdMs) ? Math.max(0.1, (now - createdMs) / 3600000) : null;

    rows.push({
      address: a.address,
      name: a.name || "Solana Pool",
      dex: formatDex(dexId),
      cohort,
      priceUsd: toNum(a.base_token_price_usd),
      change24hPct: toNum(a.price_change_percentage?.h24),
      liquidityUsd: liq,
      volume24hUsd: vol,
      buys24h: buys,
      sells24h: sells,
      buyRatioPct: totalTx > 0 ? Math.round((buys / totalTx) * 100) : 50,
      ageHours,
      volToLiq: liq > 0 ? vol / liq : 0,
    });
  }
  return rows;
}

export async function buildObservatoryReport(): Promise<RiftObservatoryReport> {
  const cfg = getApiConfig();

  const [newResp, trendResp, topResp, majorsResp] = await Promise.all([
    fetchJson<any>(`${cfg.onchainBase}/networks/solana/new_pools?page=1`, cfg.headers, 60),
    fetchJson<any>(`${cfg.onchainBase}/networks/solana/trending_pools?page=1`, cfg.headers, 60),
    fetchJson<any>(`${cfg.onchainBase}/networks/solana/pools?page=1`, cfg.headers, 60),
    fetchJson<Record<string, { usd?: number; usd_24h_change?: number }>>(
      `${cfg.v3Base}/simple/price?ids=solana,bitcoin&vs_currencies=usd&include_24hr_change=true`,
      cfg.headers,
      60
    ),
  ]);

  const newPools = mapCohort(newResp?.data, "new");
  const trendingPools = mapCohort(trendResp?.data, "trending");
  const topPools = mapCohort(topResp?.data, "top");

  // Deduplicated universe for DEX volume share
  const uniqueMap = new Map<string, PoolCohortRow>();
  for (const row of [...topPools, ...trendingPools, ...newPools]) {
    if (!uniqueMap.has(row.address)) uniqueMap.set(row.address, row);
  }
  const allUnique = Array.from(uniqueMap.values());

  const newCount = Math.max(1, newPools.length);
  const trendCount = Math.max(1, trendingPools.length);

  const survivalAbove10kPct = Math.round(
    (newPools.filter((p) => p.liquidityUsd >= 10_000).length / newCount) * 100
  );
  const survivalAbove50kPct = Math.round(
    (newPools.filter((p) => p.liquidityUsd >= 50_000).length / newCount) * 100
  );
  const survivalAbove250kPct = Math.round(
    (newPools.filter((p) => p.liquidityUsd >= 250_000).length / newCount) * 100
  );

  const medianNewLiquidityUsd = median(newPools.map((p) => p.liquidityUsd));
  const medianTrendingLiquidityUsd = median(trendingPools.map((p) => p.liquidityUsd));
  const totalSampledVolume24hUsd = allUnique.reduce((s, p) => s + p.volume24hUsd, 0);

  const newPoolAvgBuyRatioPct = Math.round(
    newPools.reduce((s, p) => s + p.buyRatioPct, 0) / newCount
  );
  const trendingPositive24hPct = Math.round(
    (trendingPools.filter((p) => p.change24hPct >= 0).length / trendCount) * 100
  );

  // Liquidity Tiers Comparison (New Launches vs Trending Survivors)
  const tierDefs = [
    { label: "Under $10K (Micro)", min: 0, max: 10_000 },
    { label: "$10K to $50K (Early)", min: 10_000, max: 50_000 },
    { label: "$50K to $250K (Mid)", min: 50_000, max: 250_000 },
    { label: "$250K+ (Liquid)", min: 250_000, max: Infinity },
  ];

  const liquidityTiers: LiquidityTierBucket[] = tierDefs.map((td) => {
    const nc = newPools.filter((p) => p.liquidityUsd >= td.min && p.liquidityUsd < td.max).length;
    const tc = trendingPools.filter((p) => p.liquidityUsd >= td.min && p.liquidityUsd < td.max).length;
    return {
      label: td.label,
      newCount: nc,
      newPct: Math.round((nc / newCount) * 100),
      trendingCount: tc,
      trendingPct: Math.round((tc / trendCount) * 100),
    };
  });

  // DEX Volume Share Breakdown
  const dexMap = new Map<string, { vol: number; liq: number; count: number }>();
  for (const p of allUnique) {
    const cur = dexMap.get(p.dex) || { vol: 0, liq: 0, count: 0 };
    cur.vol += p.volume24hUsd;
    cur.liq += p.liquidityUsd;
    cur.count += 1;
    dexMap.set(p.dex, cur);
  }
  const dexShares: DexShareRow[] = Array.from(dexMap.entries())
    .map(([dex, stat]) => ({
      dex,
      volume24hUsd: stat.vol,
      volumeSharePct:
        totalSampledVolume24hUsd > 0 ? Math.round((stat.vol / totalSampledVolume24hUsd) * 100) : 0,
      poolCount: stat.count,
      avgLiquidityUsd: stat.count > 0 ? stat.liq / stat.count : 0,
    }))
    .sort((a, b) => b.volume24hUsd - a.volume24hUsd)
    .slice(0, 6);

  const leaderDex = dexShares[0];
  const topTrending = [...trendingPools].sort((a, b) => b.volume24hUsd - a.volume24hUsd)[0];

  // Auto-computed plain-English editorial insights (zero em-dashes)
  const insights: string[] = [
    `Only ${survivalAbove50kPct}% of the latest ${newPools.length} Solana launches hold above $50K in pool liquidity, with a median new-pool reserve of ${fmtCompact(medianNewLiquidityUsd)} versus ${fmtCompact(medianTrendingLiquidityUsd)} across trending survivors.`,
    leaderDex
      ? `${leaderDex.dex} leads active Solana DEX turnover right now with ${leaderDex.volumeSharePct}% of sampled 24h volume (${fmtCompact(leaderDex.volume24hUsd)}) across ${leaderDex.poolCount} active pools.`
      : `Solana DEX liquidity remains concentrated in top venues with deep volume turnover.`,
    `Order flow on fresh launches currently averages ${newPoolAvgBuyRatioPct}% buys, while ${trendingPositive24hPct}% of trending Solana pools are trading green over the past 24 hours.`,
  ];

  // Ready-to-publish 4-post X / Substack data thread
  const dateLabel = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const xThread: string[] = [
    `1/ Solana DEX Pulse (${dateLabel}): We analyzed ${allUnique.length} live Solana pools via CoinGecko Onchain API (new launches, trending pools, and top venues). Here is what is actually surviving right now.`,
    `2/ The Launchpad Survival Funnel: Out of the ${newPools.length} newest Solana pools, ${survivalAbove10kPct}% hold above $10K liquidity, ${survivalAbove50kPct}% clear $50K, and just ${survivalAbove250kPct}% reach $250K+. Median new launch reserve sits at ${fmtCompact(medianNewLiquidityUsd)}.`,
    `3/ Venue Rotation: ${leaderDex ? `${leaderDex.dex} commands ${leaderDex.volumeSharePct}% of sampled 24h turnover (${fmtCompact(leaderDex.volume24hUsd)})` : "Top DEX pools lead volume"}. ${topTrending ? `Top trending pool by volume right now is ${topTrending.name} on ${topTrending.dex} (${fmtCompact(topTrending.volume24hUsd)} 24h vol).` : ""}`,
    `4/ Bottom line for traders: Trending survivors carry ${fmtCompact(medianTrendingLiquidityUsd)} median liquidity and ${trendingPositive24hPct}% are green in the last 24h. Explore the live interactive study and embeddable chart on Rift (powered by CoinGecko API).`,
  ];

  return {
    generatedAt: new Date().toISOString(),
    dataTier: cfg.tier,
    majors: {
      solUsd: majorsResp?.solana?.usd ?? 0,
      solChange24h: majorsResp?.solana?.usd_24h_change ?? 0,
      btcUsd: majorsResp?.bitcoin?.usd ?? 0,
      btcChange24h: majorsResp?.bitcoin?.usd_24h_change ?? 0,
    },
    headlineMetrics: {
      sampledPoolsCount: allUnique.length,
      newPoolsSampled: newPools.length,
      survivalAbove10kPct,
      survivalAbove50kPct,
      survivalAbove250kPct,
      medianNewLiquidityUsd,
      medianTrendingLiquidityUsd,
      totalSampledVolume24hUsd,
      newPoolAvgBuyRatioPct,
      trendingPositive24hPct,
    },
    liquidityTiers,
    dexShares,
    insights,
    xThread,
    newPools: newPools.slice(0, 12),
    trendingPools: trendingPools.slice(0, 12),
    topPools: topPools.slice(0, 10),
  };
}
