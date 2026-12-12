# Rift

**Solana Launchpad Survival Observatory, DEX Rotation Study & Automated Market Data Studio.**

**Live App:** https://rift-solana.netlify.app  
**Demo Video (4K 60fps):** https://youtu.be/FaN2khMUpyw  
**Embeddable Chart Widget:** https://rift-solana.netlify.app/embed  
**Live Solana Action (Blink) Brief:** `https://rift-solana.netlify.app/api/actions/brief`

Built for the **Long Tail Hackathon (Analytics, Data & Media with CoinGecko Data)**.

---

## Why Rift?

Raw token tables rarely answer the editorial questions analysts and journalists actually care about: What fraction of fresh Solana launches actually survive past $50K liquidity? Which DEX venue is capturing active flow today? How do newly launched pools compare against trending survivors?

Rift turns live CoinGecko Solana cohorts into **computed insights, embeddable `<iframe />` charts, a 1-click 4-post X research thread, and on-chain timestamped Solana research briefs**.

---

## How CoinGecko API is Used

Rift combines four live CoinGecko endpoints (automatically upgrading to **CoinGecko Analyst / Pro API** when `COINGECKO_PRO_API_KEY` is configured):

- **New Solana Pools (`/onchain/networks/solana/new_pools`)**: Samples the latest Solana pool launches to compute real survival rates (`>$10K`, `>$50K`, `>$250K`), median launch liquidity, and fresh-launch buy ratios.
- **Trending Solana Pools (`/onchain/networks/solana/trending_pools`)**: Benchmarks surviving momentum pools against fresh launches across liquidity tiers and 24h breadth.
- **Top Solana Pools (`/onchain/networks/solana/pools`)**: Aggregates 24h volume share and average reserve depth across PumpSwap, Meteora, Orca, Raydium CLMM, and Raydium AMM.
- **Majors Spot Pricing (`/simple/price?ids=solana,bitcoin`)**: Contextualizes Solana ecosystem velocity against SOL and BTC 24h moves.

Visible CoinGecko API attribution is included on the main observatory, embed widget, and generated X thread.

---

## How Solana is Used

- **Live Solana Mainnet Telemetry (`@solana/web3.js`)**: Calls `getRecentPerformanceSamples` and `getEpochInfo` directly on Solana Mainnet RPC to display real-time TPS, active Epoch, and epoch progress alongside CoinGecko market flow.
- **Wallet Standard Integration (`@solana/wallet-adapter-react`)**: Connects Phantom, Solflare, or Backpack so researchers and media teams can sign and publish immutable on-chain snapshots.
- **Live Solana Actions / Blinks (`/api/actions/brief` + `/actions.json`)**: Serves today's live CoinGecko survival summary as a shareable Blink (`GET`) and builds a verifiable Solana Memo transaction (`POST`) that timestamps today's study hash permanently on Solana mainnet.

---

## Local Setup

```bash
npm install --legacy-peer-deps
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (or `/embed` for the embeddable widget).

---

## Screenshots

### 1. Live Solana Launchpad Survival Funnel & DEX Volume Rotation
![Rift Survival Observatory](docs/screenshots/01-rift-survival-observatory.png)

### 2. Automated 4-Post X Research Thread Studio & Live Cohort Explorer
![Rift Thread Studio and Cohorts](docs/screenshots/02-rift-thread-studio-and-cohorts.png)

### 3. Live Embeddable `<iframe />` Chart Widget (`/embed`)
![Rift Embeddable Widget](docs/screenshots/03-rift-embeddable-widget.png)

---

## Attribution

Solana new pools, trending cohorts, DEX volumes, and spot prices are powered by the [CoinGecko API](https://www.coingecko.com/en/api).
