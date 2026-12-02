# ClearSol — Plain-English Solana Safety & Real-Dollar Value Companion

**Understand any Solana token or wallet in plain English — before you send, accept, or swap.**

- **Live Demo:** [https://teylerboal-dev.github.io/clearsol/](https://teylerboal-dev.github.io/clearsol/)
- **Track:** CoinGecko × Superteam Earn — *Long Tail Solana: Consumer Apps*
- **Zero Friction:** Works out of the box with no wallet required, no crypto jargon, and no API key needed (with built-in optional CoinGecko Pro Analyst API key support).

---

## Why ClearSol?

Everyday users and newcomers to Solana face three recurring headaches:
1. **Cryptic block explorers** — Checking whether a token creator can still mint unlimited supply or freeze wallets requires digging through hex fields and raw accounts.
2. **Unclear real-dollar value** — Receiving "500,000 tokens" or paying in SOL makes it hard to tell what an amount is actually worth in US dollars.
3. **Clunky payment requests** — Splitting a \$15 dinner or invoice on Solana shouldn't require manually dividing by live SOL prices.

**ClearSol** solves all three on one calm, single-input screen:
- Paste **any Solana address** (or connect Phantom/Solflare) — ClearSol automatically detects on Solana Mainnet whether it is an **SPL Token Mint** or a **Solana Wallet**.
- For tokens: shows a **0–100 Plain-English Safety Scorecard** (5 human-readable checks combining live Solana Mainnet contract authorities + CoinGecko Onchain DEX liquidity, volume, and honeypot signals) plus an instant **USD ↔ Token Value Calculator**.
- For wallets: shows **Total Real-Dollar Value** across SOL and SPL holdings, separates suspicious unverified/dust tokens from trusted assets, shows **recent confirmed Mainnet receipts**, and builds a **1-Tap Solana Pay QR code** from any US dollar amount.

---

## Screenshots

| Home & Live Trending on Solana | Token Safety Scorecard (BONK · 100/100) |
| :---: | :---: |
| ![ClearSol Home](docs/screenshots/01-home.png) | ![BONK Plain-English Safety Scorecard](docs/screenshots/02-bonk-safety.png) |

| Regulated Stablecoin Awareness (USDC · 95/100) | Wallet Real-Dollar Value & Solana Pay QR |
| :---: | :---: |
| ![USDC Stablecoin Report](docs/screenshots/03-usdc-stablecoin.png) | ![Wallet Overview and Solana Pay QR](docs/screenshots/04-wallet-solanapay.png) |

---

## How CoinGecko API is Used

ClearSol uses both **CoinGecko Core API** and **CoinGecko Onchain DEX API** (with visible *"Data powered by CoinGecko API"* attribution in the UI):

| Feature | CoinGecko Endpoint | Purpose |
| :--- | :--- | :--- |
| Live SOL ticker & USD↔SOL Solana Pay conversion | `/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true&include_market_cap=true` | Real-time SOL price, 24h % change, and exact SOL conversion for dollar-denominated Solana Pay QR requests |
| Wallet holdings real-dollar valuation | `/simple/price?ids=...&vs_currencies=usd` + `/onchain/networks/solana/tokens/multi/{mints}` | Instant USD valuation for major Solana tokens and long-tail SPL assets |
| Token safety & market depth | `/onchain/networks/solana/tokens/{mint}`, `/tokens/{mint}/info`, `/tokens/{mint}/pools` | Live pool liquidity, 24h volume, 24h buy/sell counts, DEX venue, holder count, CoinGecko listing & `gt_score`, and honeypot flag parsing |
| Live home discovery strip | `/onchain/networks/solana/trending_pools?include=base_token` | Shows 5 live trending Solana tokens users can safety-check in 1 click |

- **Pro Analyst API Support:** Supports `VITE_COINGECKO_PRO_API_KEY` (via `.env` or the in-app **API** settings dialog, kept in memory only and never committed) to route requests to `https://pro-api.coingecko.com/api/v3` and `https://pro-api.coingecko.com/api/v3/onchain/...` using `x-cg-pro-api-key`.
- **Zero-Key Out-of-the-Box Fallback:** Automatically falls back to CoinGecko Public API + GeckoTerminal Onchain API with a 45-second in-memory TTL cache so judges and users can test the live deployment immediately with zero setup.

---

## How Solana is Used

ClearSol connects directly to **Solana Mainnet** (zero mocked data):

1. **Automatic On-Chain Classification & SPL Mint Inspection (`getAccountInfo` with `jsonParsed`)**: Detects whether any pasted Base58 address is an SPL Token Mint or a Wallet, and reads live `mintAuthority`, `freezeAuthority`, `supply`, and `decimals` straight from Solana Mainnet. Includes regulated stablecoin context (USDC / USDT / PYUSD) so newcomers get accurate guidance instead of false alarms.
2. **Real Wallet Balances & Deterministic ATA Resolution (`@solana/web3.js`)**: Fetches live native SOL (`getBalance`), derives Associated Token Addresses via `PublicKey.findProgramAddressSync` (`TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA` + `ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL`), and batch-queries `getMultipleAccounts` (chunked for public CORS RPC compatibility, with automatic full `getTokenAccountsByOwner` upgrade when a custom RPC URL is set).
3. **On-Chain Activity Receipts (`getSignaturesForAddress`)**: Displays latest confirmed/failed Mainnet transactions with human-readable timestamps and Solscan receipt links.
4. **Wallet Connect & Solana Pay (`solana:` URI Spec)**: Connects Phantom / Solflare / Backpack browser wallets and generates standards-compliant **Solana Pay** QR codes (`solana:<recipient>?amount=...&spl-token=...&label=ClearSol&message=...`) priced live via CoinGecko.

---

## Quick Start (Local Development)

### Prerequisites
- Node.js 20+ and npm

### Setup & Run
```bash
git clone https://github.com/teylerboal-dev/clearsol.git
cd clearsol
cp .env.example .env   # optional: works with empty .env
npm install
npm run dev
```

### Run Tests & Production Build
```bash
npm run typecheck   # TypeScript strict check
npm test            # Vitest unit tests (safety scoring, ATA derivation, Solana Pay URIs, formatters)
npm run build       # Production bundle in dist/
```

See [`.env.example`](.env.example) for optional CoinGecko Pro Analyst API key and custom Solana RPC configuration.

---

*Market & on-chain DEX data powered by [CoinGecko API](https://www.coingecko.com/en/api). Built with React, TypeScript, Vite, and `@solana/web3.js`.*
