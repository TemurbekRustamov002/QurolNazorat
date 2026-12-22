import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  RotateCw,
  Send,
  CheckCircle2,
  Video,
  ImagePlus,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import type { ScanPublicInfo } from '../types';

interface MobileScannerPageProps {
  sessionId: string;
}

type ScanFilterMode = 'original' | 'document_bw' | 'enhanced';

const DOC_PRESETS = [
  'Pasport nusxasi',
  '086/u tibbiy ma’lumotnoma',
  'Seyf rasmi',
  'ROX ruxsatnoma',
  'Ovchilik guvohnomasi',
  'Boshqa hujjat',
];

export const MobileScannerPage: React.FC<MobileScannerPageProps> = ({ sessionId }) => {
  const [loading, setLoading] = useState(true);
  const [sessionInfo, setSessionInfo] = useState<ScanPublicInfo | null>(null);
  const [sessionError, setSessionError] = useState('');

  const [pin, setPin] = useState('');
  const [documentLabel, setDocumentLabel] = useState('Pasport nusxasi');

  const [rawImageUrl, setRawImageUrl] = useState<string | null>(null);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [filterMode, setFilterMode] = useState<ScanFilterMode>('enhanced');
  const [processedDataUrl, setProcessedDataUrl] = useState<string | null>(null);

  const [liveCameraOpen, setLiveCameraOpen] = useState(false);
  const [canUseLiveCamera, setCanUseLiveCamera] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [sentFiles, setSentFiles] = useState<string[]>([]);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setCanUseLiveCamera(Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia));
    fetch(`/api/scan/public/${encodeURIComponent(sessionId)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.valid) {
          throw new Error(data.error || 'Skaner sessiyasi topilmadi yoki muddati tugagan');
        }
        setSessionInfo(data);
        if (data.documentLabel) {
          setDocumentLabel(data.documentLabel);
        }
      })
      .catch((err) => {
        setSessionError(err instanceof Error ? err.message : 'Ulanish xatoligi');
      })
      .finally(() => setLoading(false));

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [sessionId]);

  useEffect(() => {
    if (!rawImageUrl || !canvasRef.current) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled || !canvasRef.current) return;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Resize large mobile photos to crisp readable document resolution (max 1800px)
      const maxDim = 1800;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);

      const rotated = rotationDeg === 90 || rotationDeg === 270;
      canvas.width = rotated ? h : w;
      canvas.height = rotated ? w : h;

      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotationDeg * Math.PI) / 180);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();

      if (filterMode !== 'original') {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;

        if (filterMode === 'document_bw') {
          // Crisp high-contrast black & white document scan filter
          for (let i = 0; i < data.length; i += 4) {
            const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            let val = (lum - 128) * 1.65 + 135;
            if (val > 215) val = 255;
            if (val < 35) val = 15;
            val = Math.max(0, Math.min(255, val));
            data[i] = val;
            data[i + 1] = val;
            data[i + 2] = val;
          }
        } else if (filterMode === 'enhanced') {
          // Contrast & clarity boost preserving color
          const factor = 1.25;
          for (let i = 0; i < data.length; i += 4) {
            data[i] = Math.max(0, Math.min(255, (data[i] - 128) * factor + 134));
            data[i + 1] = Math.max(0, Math.min(255, (data[i + 1] - 128) * factor + 134));
            data[i + 2] = Math.max(0, Math.min(255, (data[i + 2] - 128) * factor + 134));
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      setProcessedDataUrl(canvas.toDataURL('image/jpeg', 0.88));
    };
    img.src = rawImageUrl;
    return () => {
      cancelled = true;
    };
  }, [rawImageUrl, rotationDeg, filterMode]);

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    const reader = new FileReader();
    reader.onload = () => {
      setRawImageUrl(String(reader.result));
      setRotationDeg(0);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const openLiveCamera = async () => {
    setUploadError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      setLiveCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setUploadError('Jonli kameraga ruxsat berilmadi. Oddiy kamera tugmasidan foydalaning.');
    }
  };

  const stopLiveCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setLiveCameraOpen(false);
  };

  const captureFromLiveVideo = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = video.videoWidth || 1280;
    tempCanvas.height = video.videoHeight || 720;
    const ctx = tempCanvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, tempCanvas.width, tempCanvas.height);
    setRawImageUrl(tempCanvas.toDataURL('image/jpeg', 0.92));
    setRotationDeg(0);
    stopLiveCamera();
  };

  const handleSendToDesktop = async () => {
    if (!processedDataUrl) return;
    if (pin.trim().length !== 4) {
      setUploadError('Kompyuter ekranidagi 4 xonali tasdiqlash kodini (PIN) kiriting');
      return;
    }
    setUploadError('');
    setUploading(true);
    try {
      const idx = processedDataUrl.indexOf(',');
      const base64 = idx >= 0 ? processedDataUrl.slice(idx + 1) : processedDataUrl;
      const res = await fetch(`/api/scan/public/${encodeURIComponent(sessionId)}/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pin: pin.trim(),
          documentLabel: documentLabel.trim() || 'Skanerlangan hujjat',
          base64,
          ext: '.jpg',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Yuborishda xatolik yuz berdi');
      }
      setSentFiles((prev) => [data.file.name, ...prev]);
      setRawImageUrl(null);
      setProcessedDataUrl(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Yuborib bo‘lmadi');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center p-6 text-sm">
        Skaner sessiyasi tekshirilmoqda...
      </div>
    );
  }

  if (sessionError || !sessionInfo) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-sm w-full bg-slate-900 border border-slate-800 rounded-xl p-6 text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
          <h1 className="text-base font-semibold">Sessiya faol emas</h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            {sessionError || 'Kompyuterdagi dasturdan yangi QR kod oching.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="px-4 py-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold text-white">QurolNazorat · Mobil skaner</div>
          <div className="text-xs text-slate-400 truncate max-w-[260px]">
            {sessionInfo.hunterName}
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-emerald-400">
          <ShieldCheck className="w-4 h-4" />
          <span>Mahalliy aloqa</span>
        </div>
      </header>

      <main className="flex-1 p-4 max-w-md w-full mx-auto space-y-4 pb-10">
        {/* PIN & Document Type Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Kompyuterdagi 4 xonali kod (PIN) *
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="Masalan: 4821"
              className="w-full px-4 py-3 bg-slate-950 border border-slate-700 rounded-lg text-lg font-mono tracking-[0.35em] text-center text-white focus:outline-none focus:border-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Hujjat turi
            </label>
            <select
              value={DOC_PRESETS.includes(documentLabel) ? documentLabel : 'Boshqa hujjat'}
              onChange={(e) => setDocumentLabel(e.target.value)}
              className="w-full px-3.5 py-3 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-teal-500"
            >
              {DOC_PRESETS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Camera Viewfinder if active */}
        {liveCameraOpen && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden space-y-3 p-3">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full rounded-lg bg-black max-h-[380px] object-cover"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={captureFromLiveVideo}
                className="flex-1 min-h-[48px] bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2"
              >
                <Camera className="w-5 h-5" />
                Suratga olish
              </button>
              <button
                type="button"
                onClick={stopLiveCamera}
                className="min-h-[48px] px-4 bg-slate-800 text-slate-200 text-sm rounded-lg"
              >
                Yopish
              </button>
            </div>
          </div>
        )}

        {/* Capture Controls when no image currently previewed */}
        {!rawImageUrl && !liveCameraOpen && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFilePicked}
              className="hidden"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handleFilePicked}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="w-full min-h-[52px] px-4 py-3 bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2.5 transition-colors"
            >
              <Camera className="w-5 h-5" />
              Telefon kamerasi bilan rasmga olish
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {canUseLiveCamera && (
                <button
                  type="button"
                  onClick={openLiveCamera}
                  className="min-h-[46px] px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg flex items-center justify-center gap-2"
                >
                  <Video className="w-4 h-4" />
                  Jonli kamera
                </button>
              )}
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="min-h-[46px] px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg flex items-center justify-center gap-2"
              >
                <ImagePlus className="w-4 h-4" />
                Galereyadan tanlash
              </button>
            </div>
          </div>
        )}

        {/* Scanned Image Preview & Document Filter Controls */}
        <canvas ref={canvasRef} className="hidden" />
        {rawImageUrl && processedDataUrl && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">Skaner ko‘rinishi</span>
              <button
                type="button"
                onClick={() => setRotationDeg((d) => (d + 90) % 360)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 text-slate-200 text-xs rounded-lg"
              >
                <RotateCw className="w-3.5 h-3.5" />
                Burish 90°
              </button>
            </div>

            <div className="bg-black rounded-lg overflow-hidden border border-slate-800">
              <img
                src={processedDataUrl}
                alt="Skanerlangan hujjat"
                className="w-full max-h-[380px] object-contain mx-auto"
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 rounded-lg">
              {[
                { id: 'enhanced', label: 'Aniq rangli' },
                { id: 'document_bw', label: 'Oq-qora hujjat' },
                { id: 'original', label: 'Asl rasm' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFilterMode(m.id as ScanFilterMode)}
                  className={`min-h-[40px] px-2 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    filterMode === m.id
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setRawImageUrl(null);
                  setProcessedDataUrl(null);
                }}
                className="min-h-[48px] px-4 bg-slate-800 text-slate-200 text-xs font-medium rounded-lg"
              >
                Qayta olish
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={handleSendToDesktop}
                className="flex-1 min-h-[48px] px-4 bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                {uploading ? 'Yuborilmoqda...' : 'Kompyuterga yuborish'}
              </button>
            </div>
          </div>
        )}

        {uploadError && (
          <div className="text-xs text-red-300 bg-red-950/60 border border-red-800/70 rounded-lg px-3.5 py-2.5">
            {uploadError}
          </div>
        )}

        {sentFiles.length > 0 && (
          <div className="bg-emerald-950/40 border border-emerald-800/60 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="w-4 h-4" />
              Kompyuterdagi ovchi papkasiga saqlandi ({sentFiles.length} ta)
            </div>
            <ul className="text-xs text-emerald-200/80 font-mono space-y-1">
              {sentFiles.map((name, i) => (
                <li key={i} className="truncate">
                  {name}
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
};
