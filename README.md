# ClearSol — Plain-English Solana Safety, Value & Pay

**Search any Solana token or wallet by name or address — get a plain-English safety scorecard, interactive price history, before-you-swap slippage check, side-by-side comparison, and 1-tap Solana Pay QR code.**

- **Live App:** [https://teylerboal-dev.github.io/clearsol/](https://teylerboal-dev.github.io/clearsol/)
- **Track:** CoinGecko × Superteam Earn — *Long Tail Solana: Consumer Apps*
- **Zero Setup:** Works live out of the box with no wallet required, no crypto jargon, and no API key needed (with built-in optional CoinGecko Pro Analyst API key support).

---

## What ClearSol Solves for Everyday Solana Users

1. **Search by name, not 44-character hashes** — Live CoinGecko Onchain autocomplete lets newcomers type `"jup"`, `"bonk"`, or `"pengu"` and pick the verified mint directly, or paste any Solana token or wallet address.
2. **Plain-English Safety Scorecard (0–100)** — Verifies live Solana Mainnet `mintAuthority` and `freezeAuthority` alongside CoinGecko DEX liquidity, 24h two-way volume, trust score, and honeypot signals — with context-aware handling for regulated stablecoins (USDC, USDT, PYUSD).
3. **Interactive Price Chart + "$100 Reality Check"** — Real `24H` / `7D` / `30D` interactive price history with hover scrub and a plain-English volatility summary (*"If you put \$100 into JUP 7 days ago, it would be worth \$110.43 today…"*).
4. **Before You Swap — Dollar & Slippage Check** — Enter any everyday dollar amount (`$25` / `$100` / `$500` / `$2,500`) to see exact tokens received, SOL equivalent, and estimated pool price impact before opening a DEX.
5. **Side-by-Side Token Comparison** — Compare any two Solana tokens across safety score, on-chain permissions, pool liquidity, 24h volume, and holders with an instant plain-English takeaway.
6. **Live Long-Tail Discovery Desk & Browser Watchlist** — Explore both **Trending** and **Just Launched** long-tail Solana pools, pin favorites to a persistent Watchlist with live CoinGecko pricing, or inspect any Solana wallet with a built-in **1-tap Solana Pay QR generator**.

---

## Screenshots

| Home & Live Long-Tail Solana Discovery Desk | Token Safety, Interactive Chart & $100 Reality Check |
| :---: | :---: |
| ![ClearSol Home](docs/screenshots/01-home.png) | ![JUP Safety & Interactive Chart](docs/screenshots/02-token-chart-safety.png) |

| Before You Swap Slippage & Side-by-Side Compare | Real-Dollar Wallet Overview & Solana Pay QR |
| :---: | :---: |
| ![Swap Check & Compare](docs/screenshots/03-swap-and-compare.png) | ![Wallet Overview and Solana Pay QR](docs/screenshots/04-wallet-solanapay.png) |

---

## How CoinGecko API is Used

ClearSol integrates both **CoinGecko Core API** and **CoinGecko Onchain DEX API** (with visible *"Data powered by CoinGecko API"* attribution):

| Feature | CoinGecko Endpoint | Purpose |
| :--- | :--- | :--- |
| Live SOL ticker & Solana Pay conversion | `/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true&include_market_cap=true` | Live header ticker and USD → SOL conversion for scannable Solana Pay QR codes |
| Live name & symbol search autocomplete | `/onchain/search/pools?query={q}&network=solana&include=base_token` | Lets beginners search any Solana token by name or symbol with live price & liquidity previews |
| Token safety, DEX depth & metadata | `/onchain/networks/solana/tokens/{mint}?include=top_pools`, `/tokens/{mint}/info`, fallback `/coins/solana/contract/{mint}` | Real-time pool liquidity, 24h volume, buys/sells, DEX venue, holder count, `gt_score`, and honeypot flag parsing |
| Interactive 24H / 7D / 30D price history | `/coins/{id}/market_chart` + `/onchain/networks/solana/pools/{pool}/ohlcv/{hour\|day}` | Interactive SVG chart, hover scrub readout, and "$100 Reality Check" volatility summary |
| Live Long-Tail Solana Discovery Desk | `/onchain/networks/solana/trending_pools` & `/networks/solana/new_pools` | Surfaces live trending and freshly launched long-tail Solana pools for 1-click safety audits |
| Wallet & Watchlist real-dollar pricing | `/simple/price` + `/onchain/networks/solana/tokens/multi/{mints}` | Real-time USD valuation for verified wallet holdings and saved Watchlist items |

- **Pro Analyst API Support:** Supports `VITE_COINGECKO_PRO_API_KEY` (via `.env` or the in-app **API** settings bar, stored in browser memory only and never committed) routing to `pro-api.coingecko.com/api/v3` using `x-cg-pro-api-key`.
- **Resilient Zero-Key Fallback:** Uses CoinGecko Public + GeckoTerminal Onchain APIs with client-side pacing, 60-second TTL caching, and automatic CoinGecko Core fallback so live deployments stay responsive with zero setup.

---

## How Solana is Used

ClearSol connects directly to **Solana Mainnet** with zero mocked data:

1. **On-Chain Address Classification & SPL Mint Inspection (`getAccountInfo` `jsonParsed`)**: Automatically distinguishes SPL Token Mints from Wallets and reads live `mintAuthority`, `freezeAuthority`, `supply`, and `decimals` directly from Solana Mainnet.
2. **Deterministic Wallet Balances (`@solana/web3.js`)**: Queries native SOL (`getBalance`), derives Associated Token Addresses via `PublicKey.findProgramAddressSync`, and batch-reads `getMultipleAccounts` (chunked for public CORS RPCs, upgrading to full `getTokenAccountsByOwner` when a custom RPC URL is configured).
3. **Confirmed Mainnet Receipts (`getSignaturesForAddress`)**: Displays recent finalized transactions with relative timestamps and direct Solscan receipt links.
4. **Wallet Connect & Solana Pay (`solana:` URI Spec)**: Connects Phantom / Solflare / Backpack wallets and builds spec-compliant **Solana Pay** QR codes (`solana:<recipient>?amount=...&spl-token=...&label=ClearSol&message=...`) priced live via CoinGecko.

---

## Quick Start (Local Development)

```bash
git clone https://github.com/teylerboal-dev/clearsol.git
cd clearsol
cp .env.example .env   # optional: works out of the box with empty .env
npm install
npm run dev
```

### Tests & Production Build

```bash
npm run typecheck   # Strict TypeScript check
npm test            # 12 Vitest unit tests (safety scoring, OHLCV reality check, swap impact, ATA derivation, Solana Pay)
npm run build       # Production bundle in dist/
```

See [`.env.example`](.env.example) for optional CoinGecko Pro Analyst API key and custom Solana RPC configuration.

---

*Market & on-chain DEX data powered by [CoinGecko API](https://www.coingecko.com/en/api). Built with React, TypeScript, Vite, and `@solana/web3.js`.*
