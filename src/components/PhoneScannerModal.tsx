import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { X, Smartphone, RefreshCw, CheckCircle2, Copy, ExternalLink, Shield } from 'lucide-react';
import type { HunterWithFiles, ScanSessionInfo } from '../types';
import { formatBytes, formatDateTimeUz } from '../utils/dates';

interface PhoneScannerModalProps {
  hunters: HunterWithFiles[];
  initialHunterId?: string;
  token: string;
  onClose: () => void;
  onHunterUpdated: (updated: HunterWithFiles) => void;
}

const DOC_LABELS = [
  'Pasport nusxasi',
  '086/u tibbiy ma’lumotnoma',
  'Seyf rasmi',
  'ROX ruxsatnoma',
  'Ovchilik guvohnomasi',
  'Boshqa hujjat',
];

export const PhoneScannerModal: React.FC<PhoneScannerModalProps> = ({
  hunters,
  initialHunterId,
  token,
  onClose,
  onHunterUpdated,
}) => {
  const [hunterId, setHunterId] = useState(initialHunterId || hunters[0]?.id || '');
  const [documentLabel, setDocumentLabel] = useState(DOC_LABELS[0]);
  const [session, setSession] = useState<ScanSessionInfo | null>(null);
  const [selectedBaseUrl, setSelectedBaseUrl] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const availableBaseUrls = useMemo(() => {
    const list: Array<{ label: string; url: string }> = [];
    const currentOrigin = window.location.origin;
    if (session?.lanBaseUrls) {
      for (const lanUrl of session.lanBaseUrls) {
        list.push({ label: `Mahalliy Wi-Fi (${lanUrl})`, url: lanUrl });
      }
    }
    if (!list.some((item) => item.url === currentOrigin)) {
      list.unshift({ label: `Joriy manzil (${currentOrigin})`, url: currentOrigin });
    }
    return list;
  }, [session]);

  const scanTargetUrl = useMemo(() => {
    if (!session) return '';
    const base = selectedBaseUrl || window.location.origin;
    return `${base}/?scan=${encodeURIComponent(session.sessionId)}`;
  }, [session, selectedBaseUrl]);

  const startSession = async () => {
    if (!hunterId) return;
    setError('');
    setCreating(true);
    try {
      const res = await fetch('/api/scan/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ hunterId, documentLabel }),
      });
      const data: ScanSessionInfo & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sessiya ochib bo‘lmadi');
      setSession(data);
      // Prefer local Wi-Fi URL if running on localhost, otherwise current origin
      const isLocalhost =
        window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      if (isLocalhost && data.lanBaseUrls.length > 0) {
        setSelectedBaseUrl(data.lanBaseUrls[0]);
      } else {
        setSelectedBaseUrl(window.location.origin);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setCreating(false);
    }
  };

  useEffect(() => {
    if (hunterId) {
      startSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hunterId]);

  // Generate QR code locally via qrcode (zero external network calls)
  useEffect(() => {
    if (!scanTargetUrl) return;
    QRCode.toDataURL(scanTargetUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => {});
  }, [scanTargetUrl]);

  // Poll for incoming scanned documents every 1.5s
  useEffect(() => {
    if (!session || session.closed) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/scan/sessions/${session.sessionId}/status`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        setSession((prev) =>
          prev
            ? {
                ...prev,
                uploadedFiles: data.uploadedFiles || prev.uploadedFiles,
                closed: data.closed,
              }
            : prev
        );
        if (data.hunter && data.uploadedFiles?.length > (session.uploadedFiles?.length || 0)) {
          onHunterUpdated(data.hunter);
        }
      } catch {
        // ignore transient poll errors
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [session, token, onHunterUpdated]);

  const handleCloseAndRevoke = async () => {
    if (session) {
      fetch(`/api/scan/sessions/${session.sessionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    onClose();
  };

  const handleCopyUrl = async () => {
    if (!scanTargetUrl) return;
    try {
      await navigator.clipboard.writeText(scanTargetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-5 h-5 text-teal-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Telefon kamerasi orqali hujjat skanerlash
              </h2>
              <p className="text-xs text-slate-500">
                Olingan rasmlar to‘g‘ridan-to‘g‘ri tanlangan ovchining shaxsiy papkasiga tushadi.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseAndRevoke}
            aria-label="Yopish"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Hunter & Doc Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ovchi</label>
              <select
                value={hunterId}
                onChange={(e) => {
                  setHunterId(e.target.value);
                  setSession(null);
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-teal-700"
              >
                {hunters.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.fullName} ({h.pinfl})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Skanerlanadigan hujjat turi
              </label>
              <div className="flex gap-2">
                <select
                  value={documentLabel}
                  onChange={(e) => setDocumentLabel(e.target.value)}
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-teal-700"
                >
                  {DOC_LABELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={creating}
                  onClick={startSession}
                  title="Yangi QR kod yaratish"
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${creating ? 'animate-spin' : ''}`} />
                  Yangilash
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          {session && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* QR & PIN Panel */}
              <div className="md:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col items-center text-center">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Telefon skaner QR kodi"
                    className="w-48 h-48 rounded-lg border border-slate-200 bg-white p-1"
                  />
                ) : (
                  <div className="w-48 h-48 bg-slate-200 rounded-lg animate-pulse" />
                )}

                <div className="mt-4 w-full bg-white border border-slate-200 rounded-lg py-2.5 px-3">
                  <div className="text-xs text-slate-500">Tasdiqlash kodi (PIN)</div>
                  <div className="text-2xl font-bold font-mono tracking-[0.28em] text-slate-900 tabular-nums mt-0.5">
                    {session.pin}
                  </div>
                </div>

                <div className="mt-3 text-xs text-slate-500 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-teal-700" />
                  <span>Sessiya 15 daqiqa amal qiladi</span>
                </div>
              </div>

              {/* Connection Details & Live Incoming Queue */}
              <div className="md:col-span-7 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tarmoq manzili (telefon shu Wi-Fi tarmoqda bo‘lishi kerak)
                  </label>
                  <select
                    value={selectedBaseUrl}
                    onChange={(e) => setSelectedBaseUrl(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono bg-white focus:outline-none focus:border-teal-700"
                  >
                    {availableBaseUrls.map((u) => (
                      <option key={u.url} value={u.url}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={scanTargetUrl}
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-600"
                  />
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copied ? 'Nusxalandi' : 'Nusxalash'}
                  </button>
                  <a
                    href={scanTargetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2 bg-teal-50 hover:bg-teal-100 text-teal-800 rounded-lg text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Ochish
                  </a>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">
                      Telefondan kelgan hujjatlar ({session.uploadedFiles.length} ta)
                    </span>
                    <span className="text-xs text-slate-500">Kutilmoqda...</span>
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-200">
                    {session.uploadedFiles.length === 0 ? (
                      <div className="p-5 text-center text-xs text-slate-500 leading-relaxed">
                        Telefonda QR kodni skanerlang, <strong>{session.pin}</strong> kodini kiriting
                        va hujjatni rasmga olib yuboring. Fayl shu zahoti ovchining papkasiga saqlanadi.
                      </div>
                    ) : (
                      session.uploadedFiles.map((f, idx) => (
                        <div key={idx} className="px-4 py-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-slate-900 truncate">
                                {f.name}
                              </div>
                              <div className="text-xs text-slate-500 font-mono tabular-nums">
                                {formatBytes(f.size)} · {formatDateTimeUz(f.uploadedAt)}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={handleCloseAndRevoke}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            Skaner sessiyasini yopish
          </button>
        </div>
      </div>
    </div>
  );
};
