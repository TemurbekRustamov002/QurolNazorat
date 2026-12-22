import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  Clock,
  FilePlus2,
  ShieldCheck,
  Plus,
  Search,
  FolderOpen,
  Lock,
  Menu,
  X,
  AlertTriangle,
  Smartphone,
  Calculator,
  BarChart3,
} from 'lucide-react';
import type {
  AuthStatusResponse,
  HunterRecord,
  HunterWithFiles,
  RegistrySettings,
  VaultStatusResponse,
} from './types';
import { LockScreen } from './components/LockScreen';
import { HunterFormModal } from './components/HunterFormModal';
import { HunterDossierDrawer } from './components/HunterDossierDrawer';
import { DocumentCenter } from './components/DocumentCenter';
import { FeeCalculatorView } from './components/FeeCalculatorView';
import { ExpiryMonitor } from './components/ExpiryMonitor';
import { ReportsView } from './components/ReportsView';
import { SecurityVaultView } from './components/SecurityVaultView';
import { PhoneScannerModal } from './components/PhoneScannerModal';
import { MobileScannerPage } from './components/MobileScannerPage';
import { formatRemainingLabel, getExpirySeverity, getHunterMinDays } from './utils/dates';

type ActiveTab = 'registry' | 'expiry' | 'applications' | 'reports' | 'fees' | 'security';
type RegistryFilter = 'all' | 'attention' | 'ok';

export default function App() {
  const scanSessionParam = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('scan')?.trim() || '';
  }, []);

  const [authChecking, setAuthChecking] = useState(true);
  const [authInitialized, setAuthInitialized] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [inspectorName, setInspectorName] = useState('Mas’ul inspektor');

  const [activeTab, setActiveTab] = useState<ActiveTab>('registry');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [hunters, setHunters] = useState<HunterWithFiles[]>([]);
  const [vaultStatus, setVaultStatus] = useState<VaultStatusResponse | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [registryFilter, setRegistryFilter] = useState<RegistryFilter>('all');

  const [showHunterModal, setShowHunterModal] = useState(false);
  const [editingHunter, setEditingHunter] = useState<HunterWithFiles | null>(null);
  const [selectedHunter, setSelectedHunter] = useState<HunterWithFiles | null>(null);

  const [appGenHunterId, setAppGenHunterId] = useState<string | undefined>(undefined);
  const [appGenWeaponId, setAppGenWeaponId] = useState<string | undefined>(undefined);

  const [phoneScannerOpen, setPhoneScannerOpen] = useState(false);
  const [phoneScannerHunterId, setPhoneScannerHunterId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (scanSessionParam) {
      setAuthChecking(false);
      return;
    }
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((data: AuthStatusResponse) => {
        setAuthInitialized(data.initialized);
      })
      .catch(() => {})
      .finally(() => setAuthChecking(false));
  }, [scanSessionParam]);

  const loadWorkspaceData = useCallback(async (authToken: string) => {
    setLoadingData(true);
    setDataError('');
    try {
      const [huntersRes, statusRes] = await Promise.all([
        fetch('/api/hunters', { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch('/api/vault/status', { headers: { Authorization: `Bearer ${authToken}` } }),
      ]);
      if (huntersRes.status === 401 || statusRes.status === 401) {
        setToken(null);
        return;
      }
      if (!huntersRes.ok || !statusRes.ok) {
        throw new Error('Ma’lumotlarni yuklashda xatolik yuz berdi');
      }
      const [huntersData, statusData] = await Promise.all([huntersRes.json(), statusRes.json()]);
      setHunters(huntersData);
      setVaultStatus(statusData);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Xatolik');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      loadWorkspaceData(token);
    }
  }, [token, loadWorkspaceData]);

  const handleAuthenticated = (newToken: string, name: string) => {
    setToken(newToken);
    setInspectorName(name);
    setAuthInitialized(true);
  };

  const handleLockSession = () => {
    setToken(null);
    setHunters([]);
    setSelectedHunter(null);
  };

  const noticeDays = vaultStatus?.settings.vaultNoticeDays || 30;

  const metrics = useMemo(() => {
    let weaponsCount = 0;
    let attentionCount = 0;
    let expiredCount = 0;
    let filesCount = 0;

    for (const h of hunters) {
      weaponsCount += h.weapons.length;
      filesCount += h.files.length;
      const minDays = getHunterMinDays(h);
      if (minDays < 0) expiredCount += 1;
      if (minDays <= noticeDays) attentionCount += 1;
    }

    return {
      huntersCount: hunters.length,
      weaponsCount,
      attentionCount,
      expiredCount,
      filesCount,
    };
  }, [hunters, noticeDays]);

  const filteredHunters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return hunters.filter((h) => {
      const minDays = getHunterMinDays(h);
      if (registryFilter === 'attention' && minDays > noticeDays) return false;
      if (registryFilter === 'ok' && minDays <= noticeDays) return false;

      if (q) {
        const weaponText = h.weapons
          .map((w) => `${w.model} ${w.serialNumber} ${w.permitSeries} ${w.permitNumber}`)
          .join(' ');
        const hay = `${h.fullName} ${h.pinfl} ${h.passportSeriesNumber} ${h.region} ${h.district} ${h.phone} ${weaponText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [hunters, searchQuery, registryFilter, noticeDays]);

  const handleSaveHunter = async (payload: Partial<HunterRecord>, existingId?: string) => {
    if (!token) return;
    const url = existingId ? `/api/hunters/${existingId}` : '/api/hunters';
    const method = existingId ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Saqlashda xatolik');
    }
    await loadWorkspaceData(token);
    if (selectedHunter?.id === data.id) {
      setSelectedHunter(data);
    }
  };

  const handleDeleteHunter = async (hunterId: string) => {
    if (!token) return;
    const res = await fetch(`/api/hunters/${hunterId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    setSelectedHunter(null);
    await loadWorkspaceData(token);
  };

  const handleHunterUpdated = (updated: HunterWithFiles) => {
    setHunters((prev) => prev.map((h) => (h.id === updated.id ? updated : h)));
    if (selectedHunter?.id === updated.id) {
      setSelectedHunter(updated);
    }
    if (token) {
      fetch('/api/vault/status', { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((s) => s && setVaultStatus(s))
        .catch(() => {});
    }
  };

  const openApplicationGenerator = (hunterId?: string, weaponId?: string) => {
    setAppGenHunterId(hunterId);
    setAppGenWeaponId(weaponId);
    setSelectedHunter(null);
    setActiveTab('applications');
  };

  const handleSettingsUpdated = (next: RegistrySettings) => {
    setVaultStatus((prev) => (prev ? { ...prev, settings: next } : prev));
  };

  const openPhoneScanner = (hunterId?: string) => {
    setPhoneScannerHunterId(hunterId || hunters[0]?.id);
    setPhoneScannerOpen(true);
    setMobileMenuOpen(false);
  };

  if (scanSessionParam) {
    return <MobileScannerPage sessionId={scanSessionParam} />;
  }

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Mahalliy ombor tekshirilmoqda...
      </div>
    );
  }

  if (!token) {
    return <LockScreen initialized={authInitialized} onAuthenticated={handleAuthenticated} />;
  }

  const navItems: Array<{ id: ActiveTab; label: string; icon: typeof Users; badge?: number }> = [
    { id: 'registry', label: 'Ovchilar reyestri', icon: Users },
    {
      id: 'expiry',
      label: 'Muddatlar nazorati',
      icon: Clock,
      badge: metrics.attentionCount > 0 ? metrics.attentionCount : undefined,
    },
    { id: 'applications', label: 'Hujjatlar markazi', icon: FilePlus2 },
    { id: 'reports', label: 'Umumiy hisobot', icon: BarChart3 },
    { id: 'fees', label: 'BHM va yig‘imlar', icon: Calculator },
    { id: 'security', label: 'Xavfsizlik va zaxira', icon: ShieldCheck },
  ];

  const pageTitleMap: Record<ActiveTab, string> = {
    registry: 'Ovchilar va qurollar reyestri',
    expiry: 'Ruxsatnoma muddatlari nazorati',
    applications: 'Hujjatlar markazi (arizalar, viloyat xati, ma’lumotnoma, dalolatnoma, ROX, ballistika)',
    reports: 'Ovchilar va qurollar bo‘yicha umumiy hisobot',
    fees: 'BHM va davlat yig‘imlari kalkulyatori',
    security: 'Mahalliy xavfsizlik, BHM va zaxira sozlamalari',
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform lg:static lg:translate-x-0 no-print ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between">
          <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
            QurolNazorat
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Menyuni yopish"
            className="lg:hidden text-slate-400 hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-800/80 text-white'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="font-mono text-xs tabular-nums text-amber-300">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-slate-800">
            <button
              type="button"
              disabled={hunters.length === 0}
              onClick={() => openPhoneScanner(selectedHunter?.id)}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium text-teal-300 hover:bg-slate-800/70 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>Telefon skaner</span>
            </button>
          </div>
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="px-2">
            <div className="text-xs text-slate-400">Mas’ul inspektor</div>
            <div className="text-sm font-medium text-slate-100 truncate mt-0.5">{inspectorName}</div>
            <div className="text-xs text-slate-400 mt-1">Avtonom mahalliy rejim</div>
          </div>

          <button
            type="button"
            onClick={handleLockSession}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5" />
            Tizimni qulflash
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-6 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menyuni ochish"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-xs text-slate-500 truncate">
                {vaultStatus?.settings.departmentName || 'Nazorat-litsenziyalash bo‘limi'}
              </div>
              <h1 className="text-lg font-semibold text-slate-900 truncate">
                {pageTitleMap[activeTab]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingHunter(null);
                setShowHunterModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Yangi ovchi qo‘shish
            </button>
          </div>
        </header>

        {/* Viewport Body */}
        <main className={`flex-1 p-6 max-w-[1400px] w-full mx-auto space-y-6${selectedHunter ? ' no-print' : ''}`}>
          {dataError && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-4 py-3 no-print">
              {dataError}
            </div>
          )}

          {activeTab === 'registry' && (
            <>
              {/* 4-column summary strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Ovchilar va shaxsiy papkalar</div>
                  <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
                    {metrics.huntersCount}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">Har biri alohida disk papkasida</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Ro‘yxatdagi qurollar</div>
                  <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
                    {metrics.weaponsCount}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">Faol va muddati o‘tgan jami</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">
                    Muddati yaqin ({noticeDays} kun) / o‘tgan
                  </div>
                  <div
                    className={`text-2xl font-semibold font-mono tabular-nums mt-1 ${
                      metrics.attentionCount > 0 ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {metrics.attentionCount}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {metrics.expiredCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setActiveTab('expiry')}
                        className="text-red-700 font-medium hover:underline"
                      >
                        {metrics.expiredCount} ta muddati o‘tgan — ko‘rish
                      </button>
                    ) : (
                      'Muddati o‘tgan qurol yo‘q'
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Papkadagi hujjatlar va arizalar</div>
                  <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
                    {metrics.filesCount}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">Faqat mahalliy diskda saqlanadi</div>
                </div>
              </div>

              {/* Search & Filter Toolbar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
                  {[
                    { id: 'all', label: `Barchasi (${hunters.length})` },
                    { id: 'attention', label: `Muddati yaqin (${metrics.attentionCount})` },
                    { id: 'ok', label: 'Me’yorida' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setRegistryFilter(tab.id as RegistryFilter)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        registryFilter === tab.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  <div className="relative flex-1 md:w-80">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="F.I.Sh, JSHSHIR, qurol seriyasi yoki tuman..."
                      className="w-full pl-9 pr-3.5 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('reports')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <BarChart3 className="w-4 h-4 text-teal-700" />
                    Hisobot
                  </button>
                </div>
              </div>

              {/* Registry Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                {loadingData ? (
                  <div className="p-8 space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : filteredHunters.length === 0 ? (
                  <div className="p-12 text-center">
                    <div className="text-sm font-medium text-slate-900">Ovchilar topilmadi</div>
                    <p className="text-xs text-slate-500 mt-1 mb-4">
                      Qidiruv so‘rovini o‘zgartiring yoki yangi ovchi qo‘shing.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingHunter(null);
                        setShowHunterModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                    >
                      <Plus className="w-4 h-4" />
                      Birinchi ovchini qo‘shish
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                          <th className="py-3 px-4">Ovchi va JSHSHIR</th>
                          <th className="py-3 px-4">Shaxsiy papka</th>
                          <th className="py-3 px-4">Qurollar va ruxsatnoma</th>
                          <th className="py-3 px-4">Eng yaqin muddat</th>
                          <th className="py-3 px-4 text-right">Harakatlar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-sm">
                        {filteredHunters.map((h) => {
                          const minDays = getHunterMinDays(h);
                          const sev = getExpirySeverity(minDays, noticeDays);
                          return (
                            <tr key={h.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3.5 px-4">
                                <button
                                  type="button"
                                  onClick={() => setSelectedHunter(h)}
                                  className="font-semibold text-slate-900 hover:text-teal-700 text-left"
                                >
                                  {h.fullName}
                                </button>
                                <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 font-mono tabular-nums">
                                  <span>{h.pinfl}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{h.district || h.region}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{h.phone}</span>
                                </div>
                              </td>

                              <td className="py-3.5 px-4">
                                <button
                                  type="button"
                                  onClick={() => setSelectedHunter(h)}
                                  className="text-left group"
                                >
                                  <div className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-700 group-hover:text-teal-700">
                                    <FolderOpen className="w-3.5 h-3.5 text-slate-400 group-hover:text-teal-700 shrink-0" />
                                    <span className="truncate max-w-[200px]">{h.folderName}</span>
                                  </div>
                                  <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                                    {h.files.length} ta fayl
                                  </div>
                                </button>
                              </td>

                              <td className="py-3.5 px-4">
                                <div className="space-y-1">
                                  {h.weapons.map((w) => (
                                    <div key={w.id} className="text-xs text-slate-800">
                                      <span className="font-medium">{w.model}</span>{' '}
                                      <span className="text-slate-500 font-mono tabular-nums">
                                        ({w.caliber} · {w.permitSeries} № {w.permitNumber})
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </td>

                              <td className="py-3.5 px-4">
                                <span
                                  className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums ${
                                    sev === 'expired'
                                      ? 'text-red-700'
                                      : sev === 'urgent'
                                        ? 'text-amber-700'
                                        : sev === 'upcoming'
                                          ? 'text-amber-600'
                                          : 'text-emerald-700'
                                  }`}
                                >
                                  {sev === 'expired' && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                                  {formatRemainingLabel(minDays)}
                                </span>
                                <div className="text-xs text-slate-500 mt-0.5">
                                  Seyf: {h.safeInspectionStatus}
                                </div>
                              </td>

                              <td className="py-3.5 px-4 text-right">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedHunter(h)}
                                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                                  >
                                    Papka
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openApplicationGenerator(h.id, h.weapons[0]?.id)}
                                    className="px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
                                  >
                                    Ariza
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'expiry' && (
            <ExpiryMonitor
              hunters={hunters}
              noticeDays={noticeDays}
              onGenerateRenewal={(hId, wId) => openApplicationGenerator(hId, wId)}
              onSelectHunter={(h) => setSelectedHunter(h)}
            />
          )}

          {activeTab === 'applications' && vaultStatus && (
            <DocumentCenter
              hunters={hunters}
              settings={vaultStatus.settings}
              token={token}
              preselectedHunterId={appGenHunterId}
              preselectedWeaponId={appGenWeaponId}
              onHunterUpdated={handleHunterUpdated}
            />
          )}

          {activeTab === 'reports' && vaultStatus && (
            <ReportsView
              hunters={hunters}
              settings={vaultStatus.settings}
              token={token}
              noticeDays={noticeDays}
              onSelectHunter={(h) => setSelectedHunter(h)}
            />
          )}

          {activeTab === 'fees' && vaultStatus && (
            <FeeCalculatorView
              settings={vaultStatus.settings}
              hunters={hunters}
              token={token}
              onGoToSettings={() => setActiveTab('security')}
              onHunterUpdated={handleHunterUpdated}
            />
          )}

          {activeTab === 'security' && (
            <SecurityVaultView
              token={token}
              vaultStatus={vaultStatus}
              onSettingsUpdated={handleSettingsUpdated}
            />
          )}
        </main>
      </div>

      {/* Add/Edit Hunter Modal */}
      {showHunterModal && (
        <HunterFormModal
          initial={editingHunter}
          onClose={() => {
            setShowHunterModal(false);
            setEditingHunter(null);
          }}
          onSave={handleSaveHunter}
        />
      )}

      {/* Isolated Hunter Folder & Dossier Drawer */}
      {selectedHunter && (
        <HunterDossierDrawer
          hunter={selectedHunter}
          token={token}
          noticeDays={noticeDays}
          settings={vaultStatus?.settings}
          onClose={() => setSelectedHunter(null)}
          onEdit={(h) => {
            setEditingHunter(h);
            setShowHunterModal(true);
          }}
          onDelete={handleDeleteHunter}
          onGenerateApplication={(hId, wId) => openApplicationGenerator(hId, wId)}
          onOpenPhoneScanner={(hId) => openPhoneScanner(hId)}
          onHunterUpdated={handleHunterUpdated}
        />
      )}

      {/* Phone Camera Scanner QR Pairing Modal */}
      {phoneScannerOpen && hunters.length > 0 && (
        <PhoneScannerModal
          hunters={hunters}
          initialHunterId={phoneScannerHunterId}
          token={token}
          onClose={() => setPhoneScannerOpen(false)}
          onHunterUpdated={handleHunterUpdated}
        />
      )}
    </div>
  );
}
