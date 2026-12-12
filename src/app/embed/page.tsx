import { buildObservatoryReport } from "@/lib/riftAnalytics";

export const dynamic = "force-dynamic";

export default async function EmbedPage() {
  const report = await buildObservatoryReport();

  return (
    <div className="min-h-screen bg-[#0b0d11] text-[#f5f6f8] p-5 font-sans">
      <div className="max-w-2xl mx-auto rounded-xl border border-[#20242c] bg-[#111419] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-white">
              Solana New-Pool Liquidity Survival Funnel
            </div>
            <div className="text-xs text-[#7a808c] font-mono">
              Live CoinGecko study across {report.headlineMetrics.sampledPoolsCount} Solana pools
            </div>
          </div>
          <span className="rounded bg-[#22c55e]/10 px-2.5 py-1 font-mono text-xs font-semibold text-[#22c55e]">
            {report.headlineMetrics.survivalAbove50kPct}% &gt;$50K
          </span>
        </div>

        <div className="space-y-3">
          {report.liquidityTiers.map((tier) => (
            <div key={tier.label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#e5e7eb]">{tier.label}</span>
                <span className="font-mono text-[#8a8f98]">
                  New {tier.newPct}% | Trending {tier.trendingPct}%
                </span>
              </div>
              <div className="h-2 rounded bg-[#1b2029] overflow-hidden">
                <div className="h-full bg-[#38bdf8]" style={{ width: `${Math.max(2, tier.newPct)}%` }} />
              </div>
              <div className="h-2 rounded bg-[#1b2029] overflow-hidden">
                <div className="h-full bg-[#22c55e]" style={{ width: `${Math.max(2, tier.trendingPct)}%` }} />
              </div>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t border-[#1d2129] flex items-center justify-between text-[11px] text-[#7a808c]">
          <span>Data powered by CoinGecko API</span>
          <span>Rift Observatory</span>
        </div>
      </div>
    </div>
  );
}
