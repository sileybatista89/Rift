import { NextResponse } from "next/server";
import { PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import { buildObservatoryReport } from "@/lib/riftAnalytics";
import { getSolanaConnection } from "@/lib/solanaTelemetry";

const MEMO_PROGRAM_ID = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding",
  "X-Action-Version": "2.1.3",
  "X-Blockchain-Ids": "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: HEADERS });
}

export async function GET(req: Request) {
  const report = await buildObservatoryReport();
  const origin = new URL(req.url).origin;
  const m = report.headlineMetrics;
  const topDex = report.dexShares[0];

  return NextResponse.json(
    {
      type: "action",
      icon: `${origin}/icon.svg`,
      title: `Rift Solana Survival Brief (${m.survivalAbove50kPct}% clear $50K liq)`,
      description: `Live CoinGecko study across ${m.sampledPoolsCount} Solana pools. Leader: ${topDex?.dex || "Solana DEX"} (${topDex?.volumeSharePct || 0}% vol share). Median new launch liquidity: $${Math.round(m.medianNewLiquidityUsd).toLocaleString("en-US")}.`,
      label: "Timestamp Research Brief On-Chain",
      links: {
        actions: [
          {
            label: "Timestamp Today's Solana Brief On-Chain",
            href: `${origin}/api/actions/brief`,
          },
        ],
      },
    },
    { headers: HEADERS }
  );
}

export async function POST(req: Request) {
  let body: { account?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Missing JSON body." }, { status: 400, headers: HEADERS });
  }

  let payer: PublicKey;
  try {
    payer = new PublicKey(body.account || "");
  } catch {
    return NextResponse.json({ message: "Invalid Solana wallet address." }, { status: 400, headers: HEADERS });
  }

  const report = await buildObservatoryReport();
  const m = report.headlineMetrics;
  const topDex = report.dexShares[0]?.dex || "Solana";
  const conn = getSolanaConnection();
  const { blockhash } = await conn.getLatestBlockhash("confirmed");

  const memo = `Rift Solana Research Snapshot | Date: ${report.generatedAt.slice(0, 10)} | >$50K Survival: ${m.survivalAbove50kPct}% | Top DEX: ${topDex} | Powered by CoinGecko API`;

  const tx = new Transaction({ feePayer: payer, recentBlockhash: blockhash });
  tx.add(
    new TransactionInstruction({
      keys: [{ pubkey: payer, isSigner: true, isWritable: false }],
      programId: MEMO_PROGRAM_ID,
      data: Buffer.from(memo, "utf-8"),
    })
  );

  const serialized = tx.serialize({ requireAllSignatures: false, verifySignatures: false });
  return NextResponse.json(
    {
      type: "transaction",
      transaction: serialized.toString("base64"),
      message: "Sign to publish an immutable Solana Memo timestamp of today's CoinGecko research brief.",
    },
    { headers: HEADERS }
  );
}
