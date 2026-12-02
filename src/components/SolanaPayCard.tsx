import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, ExternalLink, QrCode, Sparkles } from 'lucide-react';
import { COPY, type Lang } from '../lib/i18n';
import { buildSolanaPayUri, isValidSolanaAddress } from '../lib/solana';
import { formatTokenAmount, formatUsd } from '../lib/safety';

const DEMO_WALLET = '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY';

interface SolanaPayCardProps {
  defaultRecipient?: string;
  tokenSymbol: string;
  tokenPriceUsd: number | null;
  splTokenMint?: string;
  title?: string;
  subtitle?: string;
  lang: Lang;
  showDemoFill?: boolean;
}

export function SolanaPayCard({
  defaultRecipient = '',
  tokenSymbol,
  tokenPriceUsd,
  splTokenMint,
  title,
  subtitle,
  lang,
  showDemoFill = false,
}: SolanaPayCardProps) {
  const t = COPY[lang];
  const [recipient, setRecipient] = useState(defaultRecipient);
  const [usdInput, setUsdInput] = useState('15');
  const [note, setNote] = useState(lang === 'zh' ? '聚餐 AA' : 'Dinner split');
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
      width: 220,
      margin: 2,
      color: { dark: '#141413', light: '#FFFFFF' },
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
    <section className="panel">
      <div className="panel-head">
        <div>
          <h3 className="panel-title">
            <QrCode size={17} />
            {title || t.payStandaloneTitle}
          </h3>
          <p className="panel-sub">{subtitle || t.payStandaloneSub}</p>
        </div>
        {showDemoFill && !recipient && (
          <button
            type="button"
            className="btn-outline"
            onClick={() => setRecipient(DEMO_WALLET)}
          >
            <Sparkles size={14} />
            {t.payTryDemoWallet}
          </button>
        )}
      </div>

      <div className="pay-grid">
        <div className="pay-fields">
          {!defaultRecipient && (
            <label className="field" style={{ marginBottom: 12 }}>
              <span>{t.payReceivingWallet}</span>
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder={t.payReceivingPlaceholder}
                className="mono"
              />
            </label>
          )}

          <div className="field-row">
            <label className="field">
              <span>{t.payUsdLabel}</span>
              <input
                type="number"
                min="0"
                step="any"
                value={usdInput}
                onChange={(e) => setUsdInput(e.target.value)}
                placeholder="15"
                className="tabular"
              />
            </label>
            <label className="field">
              <span>{t.payNoteLabel}</span>
              <input
                type="text"
                value={note}
                maxLength={48}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t.payNotePlaceholder}
              />
            </label>
          </div>

          <div className="conversion-bar">
            {tokenAmount !== null ? (
              <>
                <strong className="tabular">
                  {formatUsd(parsedUsd)} ≈ {formatTokenAmount(tokenAmount)} {tokenSymbol}
                </strong>
                <span className="tabular">
                  {t.payLiveRate} {formatUsd(tokenPriceUsd)} / {tokenSymbol} ({t.payViaCg})
                </span>
              </>
            ) : (
              <span>{t.payEnterPositive(tokenSymbol)}</span>
            )}
          </div>

          {payUri && (
            <div className="pay-actions">
              <button type="button" className="btn-outline" onClick={handleCopy}>
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? t.payCopied : t.payCopyUri}
              </button>
              <a className="btn-ink" href={payUri}>
                <ExternalLink size={15} />
                {t.payOpenWallet}
              </a>
            </div>
          )}
        </div>

        <div className="qr-frame">
          {qrDataUrl ? (
            <>
              <img src={qrDataUrl} alt="Solana Pay QR code" width={168} height={168} />
              <span className="qr-caption">{t.payScanCaption}</span>
            </>
          ) : (
            <div className="qr-empty">
              <QrCode size={28} />
              <span>{t.payQrEmpty}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
