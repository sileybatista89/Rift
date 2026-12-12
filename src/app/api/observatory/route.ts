import { NextResponse } from "next/server";
import { buildObservatoryReport } from "@/lib/riftAnalytics";
import { getSolanaNetworkTelemetry } from "@/lib/solanaTelemetry";

export async function GET() {
  const [report, telemetry] = await Promise.all([
    buildObservatoryReport(),
    getSolanaNetworkTelemetry(),
  ]);

  return NextResponse.json({
    report,
    telemetry,
  });
}
