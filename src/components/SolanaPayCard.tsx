import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, ExternalLink, QrCode } from 'lucide-react';
import { buildSolanaPayUri, isValidSolanaAddress } from '../lib/solana';
import { formatTokenAmount, formatUsd } from '../lib/safety';

interface SolanaPayCardProps {
  defaultRecipient?: string;
  tokenSymbol: string;
  tokenPriceUsd: number | null;
  splTokenMint?: string;
  title?: string;
}

export function SolanaPayCard({
  defaultRecipient = '',
  tokenSymbol,
  tokenPriceUsd,
  splTokenMint,
  title = 'Request Payment with Solana Pay',
}: SolanaPayCardProps) {
  const [recipient, setRecipient] = useState(defaultRecipient);
  const [usdInput, setUsdInput] = useState('10');
  const [note, setNote] = useState('Coffee split');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (defaultRecipient) setRecipient(defaultRecipient);
  }, [defaultRecipient]);

  const parsedUsd = Number(usdInput);
  const tokenAmount = useMemo(() => {
    if (!Number.isFinite(parsedUsd) || parsedUsd <= 0 || !tokenPriceUsd || tokenPriceUsd <= 0) {
      return null;
    }
    return parsedUsd / tokenPriceUsd;
  }, [parsedUsd, tokenPriceUsd]);

  const payUri = useMemo(() => {
    if (!isValidSolanaAddress(recipient)) return null;
    try {
      return buildSolanaPayUri({
        recipient,
        amount: tokenAmount ?? undefined,
        splToken: splTokenMint,
        label: 'ClearSol',
        message: note.trim() || undefined,
      });
    } catch {
      return null;
    }
  }, [recipient, tokenAmount, splTokenMint, note]);

  useEffect(() => {
    let cancelled = false;
    if (!payUri) {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(payUri, {
      width: 200,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [payUri]);

  const handleCopy = async () => {
    if (!payUri) return;
    await navigator.clipboard.writeText(payUri);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className="card pay-card">
      <div className="card-header-row">
        <div>
          <h3 className="card-title">
            <QrCode size={18} />
            {title}
          </h3>
          <p className="card-subtitle">
            Enter a dollar amount — ClearSol converts it at live CoinGecko rates into a scannable Solana Pay QR code.
          </p>
        </div>
      </div>

      <div className="pay-grid">
        <div className="pay-fields">
          {!defaultRecipient && (
            <label className="field">
              <span>Your Solana receiving wallet</span>
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="Paste your Solana wallet address…"
              />
            </label>
          )}

          <div className="field-row">
            <label className="field">
              <span>Amount in US Dollars ($)</span>
              <input
                type="number"
                min="0"
                step="any"
                value={usdInput}
                onChange={(e) => setUsdInput(e.target.value)}
                placeholder="10"
              />
            </label>
            <label className="field">
              <span>Short note (optional)</span>
              <input
                type="text"
                value={note}
                maxLength={48}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Dinner, rent, invoice…"
              />
            </label>
          </div>

          <div className="conversion-pill">
            {tokenAmount !== null ? (
              <>
                <strong>
                  {formatUsd(parsedUsd)} ≈ {formatTokenAmount(tokenAmount)} {tokenSymbol}
                </strong>
                <span>at {formatUsd(tokenPriceUsd)} / {tokenSymbol} via CoinGecko</span>
              </>
            ) : (
              <span>Enter a positive dollar amount to compute the exact {tokenSymbol} request.</span>
            )}
          </div>

          {payUri && (
            <div className="pay-actions">
              <button type="button" className="btn-secondary" onClick={handleCopy}>
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? 'Link Copied' : 'Copy Solana Pay Link'}
              </button>
              <a className="btn-primary-link" href={payUri}>
                <ExternalLink size={15} />
                Open in Wallet
              </a>
            </div>
          )}
        </div>

        <div className="qr-box">
          {qrDataUrl ? (
            <>
              <img src={qrDataUrl} alt="Solana Pay QR code" width={168} height={168} />
              <span className="qr-caption">Scan with Phantom or Solflare</span>
            </>
          ) : (
            <div className="qr-placeholder">
              <QrCode size={32} />
              <span>Enter a valid Solana wallet to generate QR</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
