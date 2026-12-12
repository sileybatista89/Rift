import { Connection } from "@solana/web3.js";

const DEFAULT_RPC = "https://api.mainnet-beta.solana.com";

export interface SolanaNetworkTelemetry {
  tps: number;
  slot: number;
  epoch: number;
  epochProgressPct: number;
  blockTimeHealthy: boolean;
}

export function getSolanaConnection(): Connection {
  return new Connection(process.env.SOLANA_RPC_URL?.trim() || DEFAULT_RPC, "confirmed");
}

export async function getSolanaNetworkTelemetry(): Promise<SolanaNetworkTelemetry> {
  try {
    const conn = getSolanaConnection();
    const [epochInfo, samples] = await Promise.all([
      conn.getEpochInfo("confirmed"),
      conn.getRecentPerformanceSamples(4).catch(() => []),
    ]);

    let tps = 0;
    if (Array.isArray(samples) && samples.length > 0) {
      const valid = samples.filter((s) => s.samplePeriodSecs > 0);
      if (valid.length > 0) {
        const totalTx = valid.reduce((sum, s) => sum + s.numTransactions, 0);
        const totalSec = valid.reduce((sum, s) => sum + s.samplePeriodSecs, 0);
        tps = Math.round(totalTx / Math.max(1, totalSec));
      }
    }

    const epochProgressPct =
      epochInfo.slotsInEpoch > 0
        ? Math.min(100, (epochInfo.slotIndex / epochInfo.slotsInEpoch) * 100)
        : 0;

    return {
      tps,
      slot: epochInfo.absoluteSlot,
      epoch: epochInfo.epoch,
      epochProgressPct,
      blockTimeHealthy: tps > 0,
    };
  } catch {
    return {
      tps: 0,
      slot: 0,
      epoch: 0,
      epochProgressPct: 0,
      blockTimeHealthy: false,
    };
  }
}
