import { useState } from 'react';
import {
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
  onInspectToken: (mint: string) => void;
}

export function WalletReportView({ report, solMarket, onInspectToken }: WalletReportViewProps) {
  const [copied, setCopied] = useState(false);
  const [showUnverified, setShowUnverified] = useState(false);

  const copyAddr = async () => {
    await navigator.clipboard.writeText(report.address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="report-stack">
      {/* Wallet Total Value Hero Card */}
      <section className="card wallet-hero-card">
        <div className="wallet-hero-top">
          <div>
            <div className="token-name-row">
              <span className="wallet-icon-badge">
                <Wallet size={20} />
              </span>
              <h2>Solana Wallet</h2>
              <span className="kind-pill">
                {report.scanMode === 'full-rpc' ? 'Full RPC Scan' : 'Mainnet Core + SOL'}
              </span>
            </div>
            <div className="address-row">
              <code>{shortenAddress(report.address, 6)}</code>
              <button type="button" className="icon-btn" onClick={copyAddr} title="Copy wallet address">
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>
              <a
                className="text-link"
                href={`https://solscan.io/account/${report.address}`}
                target="_blank"
                rel="noreferrer"
              >
                Solscan <ExternalLink size={12} />
              </a>
            </div>
          </div>

          <div className="wallet-total-box">
            <span className="wallet-total-label">Estimated Real-Dollar Value</span>
            <strong className="wallet-total-value">{formatUsd(report.totalValueUsd)}</strong>
            <span className="wallet-total-sub">
              {formatTokenAmount(report.solBalance)} SOL + {Math.max(0, report.verifiedHoldings.length - 1)} major SPL tokens
            </span>
          </div>
        </div>
      </section>

      {/* Holdings List */}
      <section className="card">
        <h3 className="card-title">What’s Inside This Wallet</h3>
        <p className="card-subtitle">
          Priced live with CoinGecko. Click <strong>Check safety</strong> on any token for its full plain-English scorecard.
        </p>

        <div className="holdings-list">
          {report.verifiedHoldings.map((h) => (
            <div key={h.mint} className="holding-row">
              <div className="holding-left">
                {h.imageUrl ? (
                  <img className="holding-avatar" src={h.imageUrl} alt={h.symbol} width={36} height={36} />
                ) : (
                  <div className="holding-avatar fallback-avatar">{h.symbol.slice(0, 2).toUpperCase()}</div>
                )}
                <div>
                  <div className="holding-name">
                    <strong>{h.name}</strong>
                    <span className="symbol-pill">{h.symbol}</span>
                  </div>
                  <div className="holding-balance">
                    {formatTokenAmount(h.balance)} {h.symbol}
                    {h.priceUsd !== null && ` · ${formatUsd(h.priceUsd)} each`}
                  </div>
                </div>
              </div>

              <div className="holding-right">
                <div className="holding-usd">{formatUsd(h.valueUsd)}</div>
                {!h.isNativeSol && (
                  <button
                    type="button"
                    className="btn-ghost-sm"
                    onClick={() => onInspectToken(h.mint)}
                  >
                    <SearchCheck size={14} />
                    Check safety
                  </button>
                )}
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
                {report.unverifiedHoldings.length > 1 ? 's' : ''} hidden to protect you from spam airdrops
              </span>
              {showUnverified ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {showUnverified && (
              <div className="holdings-list nested-list">
                {report.unverifiedHoldings.map((h) => (
                  <div key={h.mint} className="holding-row">
                    <div className="holding-left">
                      <div className="holding-avatar fallback-avatar">?</div>
                      <div>
                        <div className="holding-name">
                          <strong>{h.name}</strong>
                          <span className="symbol-pill">{h.symbol}</span>
                        </div>
                        <div className="holding-balance">
                          {formatTokenAmount(h.balance)} · {shortenAddress(h.mint, 5)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-ghost-sm"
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

      {/* Solana Pay Request Card pre-filled with this wallet */}
      <SolanaPayCard
        defaultRecipient={report.address}
        tokenSymbol="SOL"
        tokenPriceUsd={solMarket?.priceUsd ?? null}
        title="Request SOL to This Wallet (Solana Pay)"
      />

      {/* Plain-English Recent Activity */}
      <section className="card">
        <h3 className="card-title">Recent On-Chain Activity</h3>
        <p className="card-subtitle">Latest confirmed receipts directly from Solana Mainnet.</p>

        {report.recentActivity.length === 0 ? (
          <p className="empty-note">No recent transactions found on Solana Mainnet for this wallet.</p>
        ) : (
          <div className="activity-list">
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
                    <div className="activity-sub">
                      <code>{shortenAddress(tx.signature, 8)}</code>
                      {tx.memo ? ` · ${tx.memo}` : ''}
                    </div>
                  </div>
                </div>
                <div className="activity-right">
                  <span className="activity-time">{formatRelativeTime(tx.blockTime)}</span>
                  <a
                    className="text-link"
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
