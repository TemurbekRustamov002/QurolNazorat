import React, { useState } from 'react';
import { Lock, ShieldCheck, KeyRound, Eye, EyeOff } from 'lucide-react';

interface LockScreenProps {
  initialized: boolean;
  onAuthenticated: (token: string, inspectorName: string) => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({ initialized, onAuthenticated }) => {
  const [inspectorName, setInspectorName] = useState('Mas’ul inspektor');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!initialized && passcode !== confirmPasscode) {
      setError('Parollar bir-biriga mos kelmadi');
      return;
    }
    if (passcode.trim().length < 4) {
      setError('Parol kamida 4 ta belgidan iborat bo‘lishi kerak');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = initialized ? '/api/auth/login' : '/api/auth/setup';
      const payload = initialized
        ? { passcode }
        : { passcode, inspectorName: inspectorName.trim() || 'Mas’ul inspektor' };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Kirishda xatolik yuz berdi');
        return;
      }
      onAuthenticated(data.token, data.inspectorName);
    } catch {
      setError('Mahalliy server bilan bog‘lanib bo‘lmadi');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-lg bg-teal-900/60 border border-teal-700/60 flex items-center justify-center text-teal-300 shrink-0">
            {initialized ? <Lock className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
          </div>
          <div>
            <h1 className="text-lg font-semibold text-white tracking-tight">QurolNazorat</h1>
            <p className="text-xs text-slate-400">
              Nazorat-litsenziyalash mahalliy reyestri
            </p>
          </div>
        </div>

        <h2 className="text-base font-semibold text-slate-100 mb-2">
          {initialized ? 'Mahalliy bazani ochish' : 'Birinchi ishga tushirish: xavfsizlik paroli'}
        </h2>
        <p className="text-sm text-slate-400 mb-6 leading-relaxed">
          {initialized
            ? 'Ovchilar va qurollar haqidagi maxfiy ma’lumotlarni ko‘rish uchun mahalliy kirish parolini kiriting.'
            : 'Barcha ma’lumotlar faqat ushbu kompyuter diskida saqlanadi va tashqi tarmoqqa uzatilmaydi. Baza uchun kirish parolini o‘rnating.'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!initialized && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Mas’ul inspektor F.I.Sh
              </label>
              <input
                type="text"
                value={inspectorName}
                onChange={(e) => setInspectorName(e.target.value)}
                placeholder="Masalan: kapitan B.S. Alimov"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {initialized ? 'Kirish paroli' : 'Yangi kirish paroli (kamida 4 belgi)'}
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="••••••"
                autoFocus
                className="w-full pl-3.5 pr-10 py-2.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                required
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label="Parolni ko‘rsatish"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {!initialized && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Parolni tasdiqlang
              </label>
              <input
                type={showPass ? 'text' : 'password'}
                value={confirmPasscode}
                onChange={(e) => setConfirmPasscode(e.target.value)}
                placeholder="••••••"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                required
              />
            </div>
          )}

          {error && (
            <div className="text-xs text-red-400 bg-red-950/50 border border-red-800/60 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-teal-700 hover:bg-teal-600 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
          >
            <KeyRound className="w-4 h-4" />
            {submitting
              ? 'Tekshirilmoqda...'
              : initialized
                ? 'Tizimga kirish'
                : 'Parolni saqlash va ochish'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between">
          <span>Avtonom (Offline) rejim</span>
          <span>Tashqi tarmoqqa chiqish bloklangan</span>
        </div>
      </div>
    </div>
  );
};
