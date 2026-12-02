import { useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  SearchCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import type { SolMarketData, WalletInspectionResult } from '../lib/types';
import {
  formatRelativeTime,
  formatTokenAmount,
  formatUsd,
  shortenAddress,
} from '../lib/safety';
import { SolanaPayCard } from './SolanaPayCard';

interface WalletReportViewProps {
  report: WalletInspectionResult;
  solMarket: SolMarketData | null;
  isSaved: boolean;
  onToggleSave: () => void;
  onInspectToken: (mint: string) => void;
}

export function WalletReportView({
  report,
  solMarket,
  isSaved,
  onToggleSave,
  onInspectToken,
}: WalletReportViewProps) {
  const [copied, setCopied] = useState(false);
  const [showUnverified, setShowUnverified] = useState(false);

  const copyAddr = async () => {
    await navigator.clipboard.writeText(report.address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="report-stack">
      <section className="panel wallet-hero">
        <div className="verdict-top">
          <div className="token-identity">
            <span className="wallet-avatar">
              <Wallet size={22} />
            </span>
            <div>
              <div className="token-name-row">
                <h2 className="display-title">Solana Wallet</h2>
                <span className="symbol-tag">
                  {report.scanMode === 'full-rpc' ? 'Full RPC Scan' : 'Mainnet Core + SOL'}
                </span>
              </div>
              <div className="address-row">
                <code className="mono">{shortenAddress(report.address, 6)}</code>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={copyAddr}
                  title="Copy wallet address"
                  aria-label="Copy wallet address"
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                </button>
                <a
                  className="inline-link"
                  href={`https://solscan.io/account/${report.address}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Solscan <ExternalLink size={12} />
                </a>
              </div>
            </div>
          </div>

          <div className="verdict-right-col">
            <div className="price-callout">
              <div className="wallet-total-label">Estimated Dollar Value</div>
              <div className="price-main tabular">{formatUsd(report.totalValueUsd)}</div>
              <div className="wallet-total-sub tabular">
                {formatTokenAmount(report.solBalance)} SOL · {Math.max(0, report.verifiedHoldings.length - 1)} SPL tokens
              </div>
            </div>
            <div className="action-row">
              <button type="button" className="btn-outline" onClick={onToggleSave}>
                {isSaved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                <span>{isSaved ? 'Watchlisted' : 'Watchlist'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Holdings Table */}
      <section className="panel">
        <div className="panel-head">
          <div>
            <h3 className="panel-title">What’s Inside This Wallet</h3>
            <p className="panel-sub">
              Valued live with CoinGecko. Click <strong>Safety check</strong> on any token for its full scorecard and price history.
            </p>
          </div>
        </div>

        <div className="holdings-rows">
          {report.verifiedHoldings.map((h) => (
            <div key={h.mint} className="holding-row">
              <div className="holding-left">
                {h.imageUrl ? (
                  <img
                    className="holding-avatar"
                    src={h.imageUrl}
                    alt={h.symbol}
                    width={36}
                    height={36}
                  />
                ) : (
                  <div className="holding-avatar fallback-avatar">
                    {h.symbol.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="holding-name">
                    <strong>{h.name}</strong>
                    <span className="symbol-tag">{h.symbol.toUpperCase()}</span>
                  </div>
                  <div className="holding-balance tabular">
                    {formatTokenAmount(h.balance)} {h.symbol.toUpperCase()}
                    {h.priceUsd !== null && ` · ${formatUsd(h.priceUsd)} each`}
                  </div>
                </div>
              </div>

              <div className="holding-right">
                <div className="holding-usd tabular">{formatUsd(h.valueUsd)}</div>
                <span className="holding-action-slot">
                  {!h.isNativeSol ? (
                    <button
                      type="button"
                      className="btn-outline-sm"
                      onClick={() => onInspectToken(h.mint)}
                    >
                      <SearchCheck size={14} />
                      Safety check
                    </button>
                  ) : (
                    <span className="holding-native-tag">Native SOL</span>
                  )}
                </span>
              </div>
            </div>
          ))}
        </div>

        {report.unverifiedHoldings.length > 0 && (
          <div className="unverified-drawer">
            <button
              type="button"
              className="drawer-toggle"
              onClick={() => setShowUnverified((v) => !v)}
            >
              <span>
                {report.unverifiedHoldings.length} unverified / low-liquidity token
                {report.unverifiedHoldings.length > 1 ? 's' : ''} hidden to keep spam airdrops out of your way
              </span>
              {showUnverified ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {showUnverified && (
              <div className="holdings-rows nested-rows">
                {report.unverifiedHoldings.map((h) => (
                  <div key={h.mint} className="holding-row">
                    <div className="holding-left">
                      <div className="holding-avatar fallback-avatar">?</div>
                      <div>
                        <div className="holding-name">
                          <strong>{h.name}</strong>
                          <span className="symbol-tag">{h.symbol}</span>
                        </div>
                        <div className="holding-balance mono">
                          {formatTokenAmount(h.balance)} · {shortenAddress(h.mint, 5)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-outline-sm"
                      onClick={() => onInspectToken(h.mint)}
                    >
                      <SearchCheck size={14} />
                      Inspect
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Solana Pay Request Card */}
      <SolanaPayCard
        defaultRecipient={report.address}
        tokenSymbol="SOL"
        tokenPriceUsd={solMarket?.priceUsd ?? null}
        title="Request SOL to This Wallet (Solana Pay)"
      />

      {/* Recent On-Chain Receipts */}
      <section className="panel">
        <div className="panel-head">
          <div>
            <h3 className="panel-title">Recent Confirmed Receipts</h3>
            <p className="panel-sub">Latest finalized transactions directly from Solana Mainnet.</p>
          </div>
        </div>

        {report.recentActivity.length === 0 ? (
          <p className="muted-note">No recent transactions found on Solana Mainnet for this wallet.</p>
        ) : (
          <div className="activity-rows">
            {report.recentActivity.map((tx) => (
              <div key={tx.signature} className="activity-row">
                <div className="activity-left">
                  {tx.status === 'confirmed' ? (
                    <CheckCircle2 size={17} className="tx-ok" />
                  ) : (
                    <XCircle size={17} className="tx-fail" />
                  )}
                  <div>
                    <div className="activity-title">
                      {tx.status === 'confirmed' ? 'Confirmed Transaction' : 'Failed Transaction'}
                    </div>
                    <div className="activity-sub mono">
                      {shortenAddress(tx.signature, 8)}
                      {tx.memo ? ` · ${tx.memo}` : ''}
                    </div>
                  </div>
                </div>
                <div className="activity-right">
                  <span className="activity-time">{formatRelativeTime(tx.blockTime)}</span>
                  <a
                    className="inline-link"
                    href={`https://solscan.io/tx/${tx.signature}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Receipt <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
