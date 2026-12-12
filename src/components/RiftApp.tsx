"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Transaction } from "@solana/web3.js";
import {
  Copy,
  Check,
  Code2,
  Lock,
  RefreshCw,
  ExternalLink,
  Share2,
  BarChart3,
  FileText,
  Activity,
} from "lucide-react";
import type { RiftObservatoryReport, PoolCohortRow } from "@/lib/riftAnalytics";
import type { SolanaNetworkTelemetry } from "@/lib/solanaTelemetry";

const WalletMultiButton = dynamic(
  () => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  { ssr: false }
);

function fmtUsd(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "$0";
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

function fmtPct(n: number): string {
  return `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
}

export function RiftApp() {
  const { publicKey, sendTransaction } = useWallet();
  const { connection } = useConnection();

  const [report, setReport] = useState<RiftObservatoryReport | null>(null);
  const [telemetry, setTelemetry] = useState<SolanaNetworkTelemetry | null>(null);
  const [loading, setLoading] = useState(true);
  const [cohortTab, setCohortTab] = useState<"new" | "trending" | "top">("new");

  const [copiedThread, setCopiedThread] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [copiedBlink, setCopiedBlink] = useState(false);
  const [stampState, setStampState] = useState<{
    status: "idle" | "signing" | "done" | "error";
    sig?: string;
    msg?: string;
  }>({ status: "idle" });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/observatory");
      const json = await res.json();
      if (json.report) setReport(json.report);
      if (json.telemetry) setTelemetry(json.telemetry);
    } catch {
      // keep previous state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCopyThread = () => {
    if (!report) return;
    navigator.clipboard.writeText(report.xThread.join("\n\n"));
    setCopiedThread(true);
    setTimeout(() => setCopiedThread(false), 2000);
  };

  const handleCopyEmbed = () => {
    const origin = window.location.origin;
    const code = `<iframe src="${origin}/embed" width="100%" height="440" style="border:0;border-radius:12px;" loading="lazy" title="Rift Solana Survival Funnel"></iframe>`;
    navigator.clipboard.writeText(code);
    setCopiedEmbed(true);
    setTimeout(() => setCopiedEmbed(false), 2000);
  };

  const handleCopyBlink = () => {
    const origin = window.location.origin;
    const dialUrl = `https://dial.to/?action=solana-action:${encodeURIComponent(`${origin}/api/actions/brief`)}`;
    navigator.clipboard.writeText(dialUrl);
    setCopiedBlink(true);
    setTimeout(() => setCopiedBlink(false), 2000);
  };

  const handleTimestampBrief = async () => {
    if (!publicKey) {
      setStampState({
        status: "error",
        msg: "Connect Phantom or Solflare in the top right to timestamp today's brief on Solana.",
      });
      return;
    }
    setStampState({ status: "signing", msg: "Waiting for wallet signature..." });
    try {
      const res = await fetch("/api/actions/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account: publicKey.toBase58() }),
      });
      const json = await res.json();
      if (!res.ok || !json.transaction) throw new Error(json.message || "Could not prepare tx.");
      const tx = Transaction.from(Buffer.from(json.transaction, "base64"));
      const sig = await sendTransaction(tx, connection);
      setStampState({ status: "done", sig, msg: "Research brief timestamped on Solana mainnet." });
    } catch (err: any) {
      setStampState({ status: "error", msg: err?.message || "Transaction cancelled." });
    }
  };

  const activeRows: PoolCohortRow[] = report
    ? cohortTab === "new"
      ? report.newPools
      : cohortTab === "trending"
      ? report.trendingPools
      : report.topPools
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-[#090b0e] text-[#f5f6f8]">
      {/* Editorial Header + Live Solana Telemetry */}
      <header className="sticky top-0 z-30 border-b border-[#1d2129] bg-[#090b0e]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
            <img src="/icon.svg" alt="Rift" className="h-7 w-7 rounded-md" />
            <div>
              <span className="text-[16px] font-bold tracking-[-0.03em] text-white">Rift</span>
              <span className="ml-2.5 hidden sm:inline text-xs text-[#7a808c]">
                Solana Launchpad Survival Observatory &amp; Data Studio
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {telemetry && telemetry.tps > 0 && (
              <div className="hidden lg:flex items-center gap-3 font-mono text-xs tabular-nums text-[#8a8f98]">
                <span className="inline-flex items-center gap-1.5 text-[#22c55e]">
                  <Activity className="h-3.5 w-3.5" />
                  {telemetry.tps.toLocaleString("en-US")} TPS
                </span>
                <span>Epoch {telemetry.epoch} ({telemetry.epochProgressPct.toFixed(0)}%)</span>
              </div>
            )}
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#252a33] bg-[#14181f] px-3 py-1.5 text-xs font-medium text-[#d1d5db] hover:text-white transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <WalletMultiButton />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 space-y-5">
        {!report ? (
          <div className="rounded-xl border border-[#20242c] bg-[#111419] p-10 text-center text-sm text-[#8a8f98]">
            Loading live Solana pool cohorts from CoinGecko API and Solana Mainnet RPC...
          </div>
        ) : (
          <>
            {/* TOP EDITORIAL INSIGHT BANNER + KPI STRIP */}
            <section className="overflow-hidden rounded-xl border border-[#20242c] bg-[#111419]">
              <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-[#1d2129]">
                <div>
                  <h1 className="text-xl font-bold tracking-[-0.02em] text-white">
                    Solana New-Pool Survival &amp; DEX Rotation Study
                  </h1>
                  <div className="mt-1 font-mono text-xs text-[#7a808c] tabular-nums">
                    Sampled {report.headlineMetrics.sampledPoolsCount} live Solana pools | SOL $
                    {report.majors.solUsd.toFixed(2)} ({fmtPct(report.majors.solChange24h)}) | Source: CoinGecko Onchain ({report.dataTier})
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTimestampBrief}
                    disabled={stampState.status === "signing"}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#f5f6f8] px-3.5 py-2 text-xs font-semibold text-[#090b0e] hover:bg-white transition"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    {stampState.status === "signing" ? "Signing..." : "Timestamp brief on Solana"}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyEmbed}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a2f39] bg-[#181c22] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#21262e] transition"
                  >
                    {copiedEmbed ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#22c55e]" />
                        Embed copied
                      </>
                    ) : (
                      <>
                        <Code2 className="h-3.5 w-3.5 text-[#8a8f98]" />
                        Copy embed chart
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyBlink}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a2f39] bg-[#181c22] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#21262e] transition"
                  >
                    {copiedBlink ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#22c55e]" />
                        Blink copied
                      </>
                    ) : (
                      <>
                        <Share2 className="h-3.5 w-3.5 text-[#8a8f98]" />
                        Share Blink
                      </>
                    )}
                  </button>
                </div>
              </div>

              {stampState.status !== "idle" && (
                <div
                  className={`px-5 py-2.5 text-xs border-b border-[#1d2129] flex items-center justify-between ${
                    stampState.status === "done"
                      ? "bg-[#22c55e]/10 text-[#86efac]"
                      : stampState.status === "error"
                      ? "bg-[#ef4444]/10 text-[#fca5a5]"
                      : "bg-[#181c22] text-[#d1d5db]"
                  }`}
                >
                  <span>{stampState.msg}</span>
                  {stampState.sig && (
                    <a
                      href={`https://solscan.io/tx/${stampState.sig}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 underline font-semibold text-white"
                    >
                      Solscan <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}

              {/* 5 Research Headline KPIs */}
              <div className="grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 divide-x divide-[#1d2129] border-b border-[#1d2129]">
                <div className="p-4 sm:p-5">
                  <div className="text-[11px] text-[#7a808c]">New Pools Clearing $50K Liq</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#22c55e]">
                    {report.headlineMetrics.survivalAbove50kPct}%
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8a8f98]">
                    {report.headlineMetrics.survivalAbove10kPct}% clear $10K | {report.headlineMetrics.survivalAbove250kPct}% clear $250K
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  <div className="text-[11px] text-[#7a808c]">Median New-Pool Liquidity</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                    {fmtUsd(report.headlineMetrics.medianNewLiquidityUsd)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8a8f98]">
                    vs {fmtUsd(report.headlineMetrics.medianTrendingLiquidityUsd)} trending
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  <div className="text-[11px] text-[#7a808c]">Sampled 24h DEX Volume</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                    {fmtUsd(report.headlineMetrics.totalSampledVolume24hUsd)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8a8f98]">
                    Across {report.dexShares.length} Solana venues
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  <div className="text-[11px] text-[#7a808c]">New-Launch Buy Pressure</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#38bdf8]">
                    {report.headlineMetrics.newPoolAvgBuyRatioPct}%
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8a8f98]">
                    Average 24h buys vs sells
                  </div>
                </div>

                <div className="p-4 sm:p-5 col-span-2 lg:col-span-1">
                  <div className="text-[11px] text-[#7a808c]">Trending Pools Green (24h)</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                    {report.headlineMetrics.trendingPositive24hPct}%
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8a8f98]">
                    Solana momentum breadth
                  </div>
                </div>
              </div>

              {/* 3 Computed Editorial Findings (Insight Over Raw Numbers) */}
              <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#1d2129] bg-[#14181f]">
                {report.insights.map((ins, i) => (
                  <div key={i} className="p-4 text-xs text-[#c7cdd6] leading-relaxed">
                    <span className="font-mono font-semibold text-[#22c55e] mr-2">
                      Finding 0{i + 1}
                    </span>
                    {ins}
                  </div>
                ))}
              </div>
            </section>

            {/* MIDDLE ANALYTICS GRID: Survival Funnel (6 cols) + DEX Market Share (6 cols) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left 6 Cols: Liquidity Survival Funnel */}
              <div className="lg:col-span-6 rounded-xl border border-[#20242c] bg-[#111419] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white inline-flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-[#22c55e]" />
                    Liquidity survival distribution: New launches vs Trending
                  </h2>
                  <a
                    href="/embed"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-[#38bdf8] hover:underline"
                  >
                    Open embed view
                  </a>
                </div>

                <div className="flex items-center gap-4 text-[11px] font-mono text-[#8a8f98]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#38bdf8]" />
                    New launches
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#22c55e]" />
                    Trending survivors
                  </span>
                </div>

                <div className="space-y-4 pt-1">
                  {report.liquidityTiers.map((tier) => (
                    <div key={tier.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#e5e7eb]">{tier.label}</span>
                        <span className="font-mono text-[11px] tabular-nums text-[#8a8f98]">
                          New {tier.newPct}% ({tier.newCount}) | Trending {tier.trendingPct}% ({tier.trendingCount})
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-2 w-full rounded bg-[#1b2029] overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.max(2, tier.newPct)}%` }}
                            transition={{ duration: 0.6 }}
                            className="h-full bg-[#38bdf8]"
                          />
                        </div>
                        <div className="h-2 w-full rounded bg-[#1b2029] overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.max(2, tier.trendingPct)}%` }}
                            transition={{ duration: 0.6, delay: 0.08 }}
                            className="h-full bg-[#22c55e]"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right 6 Cols: DEX Volume Rotation Share */}
              <div className="lg:col-span-6 rounded-xl border border-[#20242c] bg-[#111419] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">
                    Solana DEX 24h volume rotation by venue
                  </h2>
                  <span className="font-mono text-[11px] text-[#7a808c]">
                    CoinGecko live pools
                  </span>
                </div>

                <div className="space-y-3.5 pt-1">
                  {report.dexShares.map((d) => (
                    <div key={d.dex} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <div>
                          <span className="font-semibold text-white">{d.dex}</span>
                          <span className="ml-2 font-mono text-[11px] text-[#7a808c]">
                            {d.poolCount} pools | avg liq {fmtUsd(d.avgLiquidityUsd)}
                          </span>
                        </div>
                        <span className="font-mono font-semibold tabular-nums text-[#f5f6f8]">
                          {d.volumeSharePct}% ({fmtUsd(d.volume24hUsd)})
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded bg-[#1b2029] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.max(2, d.volumeSharePct)}%` }}
                          transition={{ duration: 0.65 }}
                          className="h-full bg-[#22c55e]"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* AUTOMATED X THREAD / MEDIA RECAP STUDIO */}
            <section className="rounded-xl border border-[#20242c] bg-[#111419] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#38bdf8]" />
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Automated Market Brief &amp; X Thread Studio
                    </h2>
                    <p className="text-xs text-[#7a808c]">
                      Dynamically compiled from live CoinGecko Solana cohorts for journalists, analysts, and newsletters.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyThread}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#f5f6f8] px-4 py-2 text-xs font-semibold text-[#090b0e] hover:bg-white transition"
                >
                  {copiedThread ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#15803d]" />
                      4-post thread copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy 4-post X thread
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {report.xThread.map((post, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#20242c] bg-[#151920] p-3.5 text-xs text-[#d1d5db] leading-relaxed"
                  >
                    {post}
                  </div>
                ))}
              </div>
            </section>

            {/* LIVE COHORT DATA EXPLORER */}
            <section className="overflow-hidden rounded-xl border border-[#20242c] bg-[#111419]">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#1d2129]">
                <div className="flex items-center gap-2">
                  {(
                    [
                      { id: "new", label: `New Launches (${report.newPools.length})` },
                      { id: "trending", label: `Trending Survivors (${report.trendingPools.length})` },
                      { id: "top", label: `Top Venues (${report.topPools.length})` },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setCohortTab(t.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                        cohortTab === t.id
                          ? "bg-[#222731] text-white"
                          : "text-[#8a8f98] hover:text-white"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[11px] text-[#7a808c]">
                  Live CoinGecko Onchain API
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#1d2129] text-[#7a808c]">
                    <tr>
                      <th className="px-5 py-3 font-medium">Pool</th>
                      <th className="px-5 py-3 font-medium">Venue</th>
                      <th className="px-5 py-3 font-medium">Liquidity</th>
                      <th className="px-5 py-3 font-medium">24h Volume</th>
                      <th className="px-5 py-3 font-medium">24h Move</th>
                      <th className="px-5 py-3 font-medium text-right">Buy Ratio (24h)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1a1e26] font-mono tabular-nums">
                    {activeRows.map((row) => (
                      <tr key={row.address} className="hover:bg-[#161a21]">
                        <td className="px-5 py-3 font-sans font-semibold text-white">{row.name}</td>
                        <td className="px-5 py-3 font-sans text-[#9ca3af]">{row.dex}</td>
                        <td className="px-5 py-3 text-[#d1d5db]">{fmtUsd(row.liquidityUsd)}</td>
                        <td className="px-5 py-3 text-white">{fmtUsd(row.volume24hUsd)}</td>
                        <td
                          className={`px-5 py-3 font-semibold ${
                            row.change24hPct >= 0 ? "text-[#22c55e]" : "text-[#ef4444]"
                          }`}
                        >
                          {fmtPct(row.change24hPct)}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <span className={row.buyRatioPct >= 50 ? "text-[#22c55e]" : "text-[#ef4444]"}>
                            {row.buyRatioPct}% buys
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="mt-10 border-t border-[#1d2129]">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-3 px-4 py-4 sm:px-6 text-xs text-[#7a808c]">
          <div>
            Solana new pools, trending pools, DEX volume, and market prices powered by{" "}
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noreferrer"
              className="text-[#d1d5db] underline underline-offset-2 hover:text-white"
            >
              CoinGecko API
            </a>
            . Live network TPS, epoch telemetry, and research brief timestamps via Solana Mainnet RPC.
          </div>
          <div>Rift</div>
        </div>
      </footer>
    </div>
  );
}
