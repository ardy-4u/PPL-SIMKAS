import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';
import { Role, User, Santri, Kegiatan, AbsensiRecord, Perizinan, Keuangan, Notifikasi, PelanggaranRecord, StatusHukuman, KasOperasional } from '../types/simkas';
import { INITIAL_SANTRI, INITIAL_KEGIATAN, INITIAL_ABSENSI, INITIAL_PERIZINAN, INITIAL_KEUANGAN, INITIAL_PELANGGARAN, INITIAL_KAS_OPERASIONAL } from '../data/initialData';
import {
  computeAdminPendingNotifications,
  computeOverdueNotificationsForSantri,
  computePelanggaranAndSanksiNotifications,
  filterNotifikasisByRole,
  formatNowTimestamp,
  formatTodayDate,
} from '../utils/notificationHelpers';
import {
  PortalScope,
  getActiveRoutePath,
  resolvePortalScope,
  syncPortalUrl,
} from '../utils/portalRouting';

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS = 30_000;

function isRoleAllowedInPortal(candidateRole: string | null, scope: PortalScope): candidateRole is Role {
  if (scope === 'pengurus') return candidateRole === 'admin';
  if (scope === 'user') return candidateRole === 'santri' || candidateRole === 'ortu';
  return false;
}

function getAuthGuardStorageKey(scope: PortalScope): string {
  return `simkas_auth_guard_${scope}`;
}

function readAuthGuardState(scope: PortalScope): { attempts: number; lockoutUntil: number | null } {
  try {
    const raw = sessionStorage.getItem(getAuthGuardStorageKey(scope));
    if (!raw) return { attempts: 0, lockoutUntil: null };
    const parsed = JSON.parse(raw);
    const lockoutUntil = typeof parsed.lockoutUntil === 'number' && parsed.lockoutUntil > Date.now()
      ? parsed.lockoutUntil
      : null;
    const attempts = lockoutUntil === null && typeof parsed.lockoutUntil === 'number'
      ? 0
      : Number(parsed.attempts) || 0;
    return { attempts, lockoutUntil };
  } catch {
    return { attempts: 0, lockoutUntil: null };
  }
}

function writeAuthGuardState(scope: PortalScope, attempts: number, lockoutUntil: number | null): void {
  try {
    sessionStorage.setItem(getAuthGuardStorageKey(scope), JSON.stringify({ attempts, lockoutUntil }));
  } catch {
    // ignore storage quota errors
  }
}

interface Toast {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

interface SimkasContextType {
  portalScope: PortalScope;
  role: Role;
  currentUser: User;
  santris: Santri[];
  kegiatans: Kegiatan[];
  absensis: AbsensiRecord[];
  perizinans: Perizinan[];
  keuangans: Keuangan[];
  pelanggarans: PelanggaranRecord[];
  kasOperasionals: KasOperasional[];
  notifikasis: Notifikasi[];
  toasts: Toast[];
  currentView: string;
  isDbModalOpen: boolean;
  isLoginModalOpen: boolean;
  isLoggedIn: boolean;
  failedLoginAttempts: number;
  lockoutUntil: number | null;
  loginError: string | null;
  setRole: (role: Role) => void;
  setCurrentView: (view: string) => void;
  setIsDbModalOpen: (open: boolean) => void;
  setIsLoginModalOpen: (open: boolean) => void;
  login: (email: string, pass: string) => boolean;
  logout: () => void;
  showToast: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  
  // CRUD Santri
  addSantri: (santri: Omit<Santri, 'id'>) => void;
  updateSantri: (id: string, santri: Partial<Santri>) => void;
  deleteSantri: (id: string) => void;
  
  // Absensi
  addAbsensi: (record: Omit<AbsensiRecord, 'id' | 'timestamp'>) => void;
  quickScanRFID: (santriNis: string, kegiatanId: string) => boolean;
  
  // Perizinan
  submitIzin: (izin: Omit<Perizinan, 'id' | 'status' | 'tglPengajuan'>) => void;
  verifyIzin: (id: string, approve: boolean, catatan?: string) => void;
  
  // Keuangan Personal Santri
  submitPembayaran: (pembayaran: Omit<Keuangan, 'id' | 'status'>) => void;
  verifyPembayaran: (id: string, valid: boolean, catatan?: string) => void;

  // Kedisiplinan & Pelanggaran Santri
  addPelanggaran: (record: Omit<PelanggaranRecord, 'id'>) => void;
  updateStatusHukuman: (id: string, status: StatusHukuman, catatan?: string) => void;
  deletePelanggaran: (id: string) => void;

  // Buku Kas Operasional Pesantren
  addKasOperasional: (record: Omit<KasOperasional, 'id'>) => void;
  deleteKasOperasional: (id: string) => void;
  
  // Notifikasi
  visibleNotifikasis: Notifikasi[];
  isLoginNotifPopupOpen: boolean;
  setIsLoginNotifPopupOpen: (open: boolean) => void;
  selectedNotifForDetail: Notifikasi | null;
  setSelectedNotifForDetail: (notif: Notifikasi | null) => void;
  markNotifRead: (id: string) => void;
  markAllNotifRead: () => void;
  dismissLoginPopup: (markRead?: boolean) => void;
  
  // DB & Demo Utilities
  resetDatabase: () => void;
  importDatabaseJson: (jsonString: string) => boolean;
  exportDatabaseJson: () => string;
  getMysqlSchemaSql: () => string;
}

const USERS: Record<Role, User> = {
  admin: {
    id: 'u-admin',
    name: 'Achmad Jauhari S.T., M.Kom',
    email: 'jauhari@trunojoyo.ac.id',
    role: 'admin',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150',
  },
  santri: {
    id: 's1',
    name: 'David Febrianto',
    email: 'david@santri.darutthalibin.id',
    role: 'santri',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
    nis: '230411100062',
    kamar: 'A-01',
    angkatan: 2023,
    noHp: '081234567890',
    waliName: 'Bpk. Rahmat',
    waliHp: '082133445566'
  },
  ortu: {
    id: 'u-ortu',
    name: 'Bpk. Rahmat (Wali Santri David Febrianto)',
    email: 'rahmat.wali@gmail.com',
    role: 'ortu',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
  }
};

const SimkasContext = createContext<SimkasContextType | undefined>(undefined);

export const SimkasProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [portalScope, setPortalScope] = useState<PortalScope>(() => resolvePortalScope());

  const initialSession = useMemo(() => {
    const scope = resolvePortalScope();
    const loggedInFlag = localStorage.getItem('simkas_is_logged_in') === 'true';
    const savedScope = localStorage.getItem('simkas_portal_scope');
    const savedRole = localStorage.getItem('simkas_role');

    if (loggedInFlag && savedScope === scope && isRoleAllowedInPortal(savedRole, scope)) {
      return { isLoggedIn: true, role: savedRole };
    }
    return {
      isLoggedIn: false,
      role: (scope === 'pengurus' ? 'admin' : 'santri') as Role,
    };
  }, []);

  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(initialSession.isLoggedIn);
  const [role, setRoleState] = useState<Role>(initialSession.role);

  const [currentView, setCurrentView] = useState<string>('dashboard');
  const [isDbModalOpen, setIsDbModalOpen] = useState<boolean>(false);

  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(() => !initialSession.isLoggedIn);

  const initialGuard = useMemo(() => readAuthGuardState(resolvePortalScope()), []);
  const [failedLoginAttempts, setFailedLoginAttempts] = useState<number>(initialGuard.attempts);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(initialGuard.lockoutUntil);
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    syncPortalUrl(portalScope);

    const handleRouteChange = () => {
      const nextScope = resolvePortalScope(getActiveRoutePath());
      setPortalScope(nextScope);
      syncPortalUrl(nextScope);

      const loggedInFlag = localStorage.getItem('simkas_is_logged_in') === 'true';
      const savedScope = localStorage.getItem('simkas_portal_scope');
      const savedRole = localStorage.getItem('simkas_role');

      if (loggedInFlag && savedScope === nextScope && isRoleAllowedInPortal(savedRole, nextScope)) {
        setIsLoggedIn(true);
        setRoleState(savedRole);
        setIsLoginModalOpen(false);
      } else {
        setIsLoggedIn(false);
        setRoleState(nextScope === 'pengurus' ? 'admin' : 'santri');
        setIsLoginModalOpen(nextScope !== 'unknown');
      }

      const guard = readAuthGuardState(nextScope);
      setFailedLoginAttempts(guard.attempts);
      setLockoutUntil(guard.lockoutUntil);
      setLoginError(null);
      setCurrentView('dashboard');
    };

    window.addEventListener('popstate', handleRouteChange);
    window.addEventListener('hashchange', handleRouteChange);
    return () => {
      window.removeEventListener('popstate', handleRouteChange);
      window.removeEventListener('hashchange', handleRouteChange);
    };
  }, [portalScope]);
  
  // Auto-migration to ensure all clients use updated roster (David Febrianto & Kelompok 4 PPL)
  const DATA_VERSION = 'v9_notif_revisi';
  const savedVersion = localStorage.getItem('simkas_version');
  if (savedVersion !== DATA_VERSION) {
    localStorage.setItem('simkas_version', DATA_VERSION);
    localStorage.setItem('simkas_santris', JSON.stringify(INITIAL_SANTRI));
    localStorage.setItem('simkas_keuangans', JSON.stringify(INITIAL_KEUANGAN));
    localStorage.setItem('simkas_absensis', JSON.stringify(INITIAL_ABSENSI));
    localStorage.setItem('simkas_perizinans', JSON.stringify(INITIAL_PERIZINAN));
    localStorage.setItem('simkas_pelanggarans', JSON.stringify(INITIAL_PELANGGARAN));
    localStorage.setItem('simkas_kas_operasionals', JSON.stringify(INITIAL_KAS_OPERASIONAL));
    localStorage.removeItem('simkas_notifikasis');
  }

  const [santris, setSantris] = useState<Santri[]>(() => {
    const saved = localStorage.getItem('simkas_santris');
    const parsed: Santri[] = saved ? JSON.parse(saved) : INITIAL_SANTRI;
    return parsed.map(s => (s.id === 's1' && s.name === 'Muhammad Hanif') ? { ...s, name: 'David Febrianto', nis: '230411100062' } : s);
  });

  const [kegiatans, setKegiatans] = useState<Kegiatan[]>(() => {
    const saved = localStorage.getItem('simkas_kegiatans');
    return saved ? JSON.parse(saved) : INITIAL_KEGIATAN;
  });

  const [absensis, setAbsensis] = useState<AbsensiRecord[]>(() => {
    const saved = localStorage.getItem('simkas_absensis');
    return saved ? JSON.parse(saved) : INITIAL_ABSENSI;
  });

  const [perizinans, setPerizinans] = useState<Perizinan[]>(() => {
    const saved = localStorage.getItem('simkas_perizinans');
    return saved ? JSON.parse(saved) : INITIAL_PERIZINAN;
  });

  const [keuangans, setKeuangans] = useState<Keuangan[]>(() => {
    const saved = localStorage.getItem('simkas_keuangans');
    return saved ? JSON.parse(saved) : INITIAL_KEUANGAN;
  });

  const [pelanggarans, setPelanggarans] = useState<PelanggaranRecord[]>(() => {
    const saved = localStorage.getItem('simkas_pelanggarans');
    return saved ? JSON.parse(saved) : INITIAL_PELANGGARAN;
  });

  const [kasOperasionals, setKasOperasionals] = useState<KasOperasional[]>(() => {
    const saved = localStorage.getItem('simkas_kas_operasionals');
    return saved ? JSON.parse(saved) : INITIAL_KAS_OPERASIONAL;
  });

  const INITIAL_NOTIFIKASIS: Notifikasi[] = [
    {
      id: 'n-sys-1',
      targetRoles: ['santri', 'ortu'],
      category: 'sistem',
      title: 'Sistem Diperbarui ke SIMKAS v2.0',
      message: 'SIMKAS versi 2.0 (PPL Kelompok 4) aktif dengan integrasi notifikasi otomatis dan pemantauan santri real-time.',
      type: 'info',
      timestamp: 'Hari ini',
      read: false,
      important: false,
      actionView: 'dashboard',
      dedupeKey: 'sys-v2-launch',
    },
  ];

  const [notifikasis, setNotifikasis] = useState<Notifikasi[]>(() => {
    const saved = localStorage.getItem('simkas_notifikasis');
    return saved ? JSON.parse(saved) : INITIAL_NOTIFIKASIS;
  });

  const [isLoginNotifPopupOpen, setIsLoginNotifPopupOpen] = useState<boolean>(false);
  const [selectedNotifForDetail, setSelectedNotifForDetail] = useState<Notifikasi | null>(null);
  const lastPopupDismissedRoleRef = useRef<string | null>(null);

  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    localStorage.setItem('simkas_santris', JSON.stringify(santris));
  }, [santris]);

  useEffect(() => {
    localStorage.setItem('simkas_kegiatans', JSON.stringify(kegiatans));
  }, [kegiatans]);

  useEffect(() => {
    localStorage.setItem('simkas_absensis', JSON.stringify(absensis));
  }, [absensis]);

  useEffect(() => {
    localStorage.setItem('simkas_perizinans', JSON.stringify(perizinans));
  }, [perizinans]);

  useEffect(() => {
    localStorage.setItem('simkas_keuangans', JSON.stringify(keuangans));
  }, [keuangans]);

  useEffect(() => {
    localStorage.setItem('simkas_pelanggarans', JSON.stringify(pelanggarans));
  }, [pelanggarans]);

  useEffect(() => {
    localStorage.setItem('simkas_kas_operasionals', JSON.stringify(kasOperasionals));
  }, [kasOperasionals]);

  useEffect(() => {
    localStorage.setItem('simkas_notifikasis', JSON.stringify(notifikasis));
  }, [notifikasis]);

  // Automatic Sync: Overdue Payments, Pelanggaran & Sanksi (Santri/Wali), and Pending Approvals (Admin)
  useEffect(() => {
    const david = santris.find(s => s.id === 's1');
    const computedOverdue = david ? computeOverdueNotificationsForSantri(david, keuangans) : [];
    const computedPelanggaranSanksi = david ? computePelanggaranAndSanksiNotifications(david, pelanggarans) : [];
    const computedAdminPending = computeAdminPendingNotifications(perizinans, keuangans);
    const allSynced = [...computedAdminPending, ...computedOverdue, ...computedPelanggaranSanksi];

    const isSyncedId = (id: string) =>
      id.startsWith('notif-overdue-') ||
      id.startsWith('notif-pel-') ||
      id.startsWith('notif-sanksi-') ||
      id.startsWith('notif-admin-');

    setNotifikasis(prev => {
      const manualItems = prev.filter(n => !isSyncedId(n.id) && n.category !== 'kegiatan');
      const existingSyncedMap = new Map(
        prev.filter(n => isSyncedId(n.id)).map(n => [n.id, n])
      );

      const mergedSynced = allSynced.map(fresh => {
        const existing = existingSyncedMap.get(fresh.id);
        if (existing && existing.dedupeKey === fresh.dedupeKey) {
          return { ...fresh, read: existing.read };
        }
        return fresh;
      });

      const nextList = [...mergedSynced, ...manualItems];
      if (JSON.stringify(prev) === JSON.stringify(nextList)) return prev;
      return nextList;
    });
  }, [keuangans, pelanggarans, perizinans, santris]);

  const currentUser = USERS[role];

  const visibleNotifikasis = useMemo(
    () => filterNotifikasisByRole(notifikasis, role, currentUser.id),
    [notifikasis, role, currentUser.id]
  );

  // Automatic Login Notification Popup Trigger
  useEffect(() => {
    if (!isLoggedIn || isLoginModalOpen) return;
    const unreadImportant = visibleNotifikasis.filter(n => !n.read && n.important);
    const signature = `${role}:${unreadImportant.map(n => n.id).join(',')}`;
    if (unreadImportant.length > 0 && lastPopupDismissedRoleRef.current !== signature) {
      setIsLoginNotifPopupOpen(true);
    }
  }, [isLoggedIn, isLoginModalOpen, role, visibleNotifikasis]);

  const showToast = (message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  };

  const setRole = (newRole: Role) => {
    if (portalScope !== 'user' || newRole === 'admin') {
      showToast('Akses peran Pengurus hanya tersedia melalui portal internal pengurus.', 'error');
      return;
    }
    lastPopupDismissedRoleRef.current = null;
    setRoleState(newRole);
    localStorage.setItem('simkas_role', newRole);
    const roleNames: Record<Role, string> = {
      admin: 'Pengurus / Dosen',
      santri: 'Santri (David Febrianto)',
      ortu: 'Wali Santri (Bpk. Rahmat)'
    };
    showToast(`Beralih peran ke: ${roleNames[newRole]}`, 'success');
  };

  const login = (email: string, pass: string): boolean => {
    if (portalScope === 'unknown') {
      showToast('URL portal tidak valid.', 'error');
      return false;
    }

    const now = Date.now();
    const currentGuard = readAuthGuardState(portalScope);
    if (currentGuard.lockoutUntil && now < currentGuard.lockoutUntil) {
      const remainingSec = Math.ceil((currentGuard.lockoutUntil - now) / 1000);
      const msg = `Terlalu banyak percobaan login gagal. Coba lagi dalam ${remainingSec} detik.`;
      setLockoutUntil(currentGuard.lockoutUntil);
      setLoginError(msg);
      showToast(msg, 'error');
      return false;
    }

    const trimEmail = email.trim().toLowerCase();
    let authenticatedRole: Role | null = null;
    let successMsg = '';

    if (portalScope === 'pengurus') {
      if (trimEmail === 'jauhari@trunojoyo.ac.id' && pass === 'admin123') {
        authenticatedRole = 'admin';
        successMsg = 'Berhasil login sebagai Pengurus / Dosen (Admin) ✅';
      }
    } else if (portalScope === 'user') {
      if ((trimEmail === 'david@santri.darutthalibin.id' || trimEmail === 'hanif@santri.darutthalibin.id') && pass === 'santri123') {
        authenticatedRole = 'santri';
        successMsg = 'Berhasil login sebagai Santri (David Febrianto) ✅';
      } else if ((trimEmail === 'rahmat.wali@gmail.com' || trimEmail === 'abdullah.wali@gmail.com') && pass === 'ortu123') {
        authenticatedRole = 'ortu';
        successMsg = 'Berhasil login sebagai Wali Santri (Bpk. Rahmat) ✅';
      }
    }

    if (authenticatedRole) {
      lastPopupDismissedRoleRef.current = null;
      setRoleState(authenticatedRole);
      setIsLoggedIn(true);
      setIsLoginModalOpen(false);
      setCurrentView('dashboard');
      setFailedLoginAttempts(0);
      setLockoutUntil(null);
      setLoginError(null);
      writeAuthGuardState(portalScope, 0, null);
      localStorage.setItem('simkas_is_logged_in', 'true');
      localStorage.setItem('simkas_role', authenticatedRole);
      localStorage.setItem('simkas_portal_scope', portalScope);
      showToast(successMsg, 'success');
      return true;
    }

    const nextAttempts = currentGuard.attempts + 1;
    const nextLockout = nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS ? now + LOGIN_LOCKOUT_MS : null;
    writeAuthGuardState(portalScope, nextAttempts, nextLockout);
    setFailedLoginAttempts(nextAttempts);
    setLockoutUntil(nextLockout);

    const errMsg = nextLockout
      ? `❌ Batas percobaan tercapai (${MAX_FAILED_LOGIN_ATTEMPTS}x gagal). Akses dikunci selama 30 detik.`
      : portalScope === 'pengurus'
        ? `❌ Autentikasi Pengurus gagal. Sisa percobaan: ${MAX_FAILED_LOGIN_ATTEMPTS - nextAttempts}x.`
        : '❌ Login Gagal: Email atau kata sandi tidak sesuai untuk Portal Santri & Wali Santri!';

    setLoginError(errMsg);
    showToast(errMsg, 'error');
    return false;
  };

  const logout = () => {
    localStorage.removeItem('simkas_is_logged_in');
    localStorage.removeItem('simkas_role');
    localStorage.removeItem('simkas_portal_scope');
    setIsLoggedIn(false);
    setIsDbModalOpen(false);
    setIsLoginNotifPopupOpen(false);
    window.location.href = '/dashboard.html';
  };

  const pushNotifikasis = (items: Array<Omit<Notifikasi, 'id' | 'timestamp' | 'read'> & { id?: string }>) => {
    const timestamp = formatNowTimestamp();
    setNotifikasis(prev => {
      const existingKeys = new Set(prev.map(n => n.dedupeKey).filter(Boolean));
      const additions: Notifikasi[] = [];
      items.forEach((item, idx) => {
        if (item.dedupeKey && existingKeys.has(item.dedupeKey)) return;
        additions.push({
          ...item,
          id: item.id || `n-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp,
          read: false,
        });
      });
      return additions.length > 0 ? [...additions, ...prev] : prev;
    });
  };

  const requireAdminGuard = (): boolean => {
    if (!isLoggedIn || portalScope !== 'pengurus' || role !== 'admin') {
      showToast('Akses ditolak: tindakan ini khusus untuk Pengurus terautentikasi.', 'error');
      return false;
    }
    return true;
  };

  // CRUD Santri
  const addSantri = (newSantriData: Omit<Santri, 'id'>) => {
    if (!requireAdminGuard()) return;
    const id = `s-${Date.now()}`;
    const newSantri: Santri = { id, ...newSantriData };
    setSantris(prev => [newSantri, ...prev]);
    showToast(`Berhasil menambahkan santri ${newSantri.name}`, 'success');
  };

  const updateSantri = (id: string, data: Partial<Santri>) => {
    if (!requireAdminGuard()) return;
    setSantris(prev => prev.map(s => s.id === id ? { ...s, ...data } : s));
    showToast('Data santri berhasil diperbarui', 'success');
  };

  const deleteSantri = (id: string) => {
    if (!requireAdminGuard()) return;
    const target = santris.find(s => s.id === id);
    setSantris(prev => prev.filter(s => s.id !== id));
    showToast(`Santri ${target?.name || ''} telah dihapus dari sistem`, 'warning');
  };

  // Absensi
  const addAbsensi = (record: Omit<AbsensiRecord, 'id' | 'timestamp'>) => {
    if (!requireAdminGuard()) return;
    const id = `ab-${Date.now()}`;
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    setAbsensis(prev => [{ id, timestamp, ...record }, ...prev]);
    showToast(`Absensi ${record.santriNama} (${record.status.toUpperCase()}) disimpan`, 'success');
  };

  const quickScanRFID = (santriNis: string, kegiatanId: string): boolean => {
    if (!requireAdminGuard()) return false;
    const targetSantri = santris.find(s => s.nis === santriNis || s.name.toLowerCase().includes(santriNis.toLowerCase()));
    if (!targetSantri) {
      showToast('Santri tidak ditemukan! Periksa NIS atau Nama.', 'error');
      return false;
    }
    const targetKegiatan = kegiatans.find(k => k.id === kegiatanId);
    if (!targetKegiatan) {
      showToast('Kegiatan tidak valid', 'error');
      return false;
    }

    const todayStr = new Date().toISOString().substring(0, 10);
    // Check if already present
    const exists = absensis.find(a => a.santriId === targetSantri.id && a.kegiatanId === kegiatanId && a.tanggal === todayStr);
    if (exists) {
      showToast(`${targetSantri.name} sudah tercatat hadir pada kegiatan ini hari ini!`, 'warning');
      return false;
    }

    addAbsensi({
      kegiatanId,
      kegiatanNama: targetKegiatan.nama,
      tanggal: todayStr,
      santriId: targetSantri.id,
      santriNama: targetSantri.name,
      status: 'hadir',
      dicatatOleh: 'RFID Scanner / QR Code',
    });

    return true;
  };

  // Perizinan
  const submitIzin = (izinData: Omit<Perizinan, 'id' | 'status' | 'tglPengajuan'>) => {
    const id = `iz-${Date.now()}`;
    const tglPengajuan = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const newIzin: Perizinan = {
      id,
      ...izinData,
      status: 'pending',
      tglPengajuan
    };
    setPerizinans(prev => [newIzin, ...prev]);
    showToast('Surat izin berhasil diajukan! Menunggu persetujuan pengurus.', 'success');
  };

  const verifyIzin = (id: string, approve: boolean, catatan?: string) => {
    if (!requireAdminGuard()) return;
    const status: 'disetujui' | 'ditolak' = approve ? 'disetujui' : 'ditolak';
    const target = perizinans.find(iz => iz.id === id);
    setPerizinans(prev => prev.map(iz => {
      if (iz.id === id) {
        return {
          ...iz,
          status,
          catatanAdmin: catatan || (approve ? 'Disetujui oleh pengurus pondok.' : 'Ditolak.'),
          diverifikasiOleh: currentUser.name
        };
      }
      return iz;
    }));
    showToast(`Pengajuan izin telah ${status.toUpperCase()}`, approve ? 'success' : 'error');

    if (target) {
      pushNotifikasis([
        {
          santriId: target.santriId,
          targetRoles: ['santri'],
          category: 'perizinan',
          title: `Pengajuan Izin ${approve ? 'Disetujui' : 'Ditolak'}`,
          message: `Izin ${target.jenis} (${target.tglBerangkat} s/d ${target.tglKembali}) telah ${status} oleh pengurus.`,
          type: approve ? 'success' : 'error',
          eventDate: target.tglBerangkat,
          important: !approve,
          actionView: 'perizinan',
          actionLabel: 'Lihat Status Izin',
          dedupeKey: `izin-verify-${id}-${status}-santri`,
        },
        {
          santriId: target.santriId,
          targetRoles: ['ortu'],
          category: 'perizinan',
          title: `Informasi Izin Santri (${target.santriNama})`,
          message: `Pengajuan izin ${target.jenis} ananda ${target.santriNama} pada ${target.tglBerangkat} s/d ${target.tglKembali} berstatus ${status.toUpperCase()}.`,
          type: approve ? 'success' : 'warning',
          eventDate: target.tglBerangkat,
          actionView: 'perizinan',
          actionLabel: 'Lihat Izin Santri',
          dedupeKey: `izin-verify-${id}-${status}-ortu`,
        }
      ]);
    }
  };

  // Keuangan
  const submitPembayaran = (pembayaranData: Omit<Keuangan, 'id' | 'status'>) => {
    const id = `ke-${Date.now()}`;
    const newPem: Keuangan = {
      id,
      ...pembayaranData,
      status: 'pending'
    };
    setKeuangans(prev => [newPem, ...prev]);
    showToast('Bukti pembayaran berhasil diunggah! Menunggu verifikasi bendahara.', 'success');

    const jenisLabel = pembayaranData.jenis === 'kas_santri' ? 'Iuran Kas Santri' : 'SPP';
    const targetView = pembayaranData.jenis === 'kas_santri' ? 'kas-santri' : 'spp';

    pushNotifikasis([
      {
        santriId: pembayaranData.santriId,
        targetRoles: ['santri', 'ortu'],
        category: 'pembayaran',
        title: `Pembayaran ${jenisLabel} Diajukan`,
        message: `Bukti transfer ${jenisLabel} periode ${pembayaranData.bulan} (Rp ${pembayaranData.jumlah.toLocaleString('id-ID')}) untuk ${pembayaranData.santriNama} sedang menunggu verifikasi bendahara.`,
        type: 'info',
        eventDate: pembayaranData.tglBayar,
        actionView: targetView,
        actionLabel: 'Lihat Status Pembayaran',
        dedupeKey: `pay-submit-${id}-user`,
      }
    ]);
  };

  const verifyPembayaran = (id: string, valid: boolean, catatan?: string) => {
    if (!requireAdminGuard()) return;
    const status: 'lunas' | 'gagal' = valid ? 'lunas' : 'gagal';
    const target = keuangans.find(ke => ke.id === id);
    setKeuangans(prev => prev.map(ke => {
      if (ke.id === id) {
        return {
          ...ke,
          status,
          catatan: catatan || ke.catatan,
          verifikator: currentUser.name,
          tglVerifikasi: new Date().toISOString().replace('T', ' ').substring(0, 19)
        };
      }
      return ke;
    }));
    showToast(`Verifikasi pembayaran ${status === 'lunas' ? 'DITERIMA / LUNAS' : 'DITOLAK'}`, valid ? 'success' : 'error');

    if (target) {
      const jenisLabel = target.jenis === 'kas_santri' ? 'Iuran Kas Santri' : 'SPP';
      const targetView = target.jenis === 'kas_santri' ? 'kas-santri' : 'spp';

      pushNotifikasis([
        {
          santriId: target.santriId,
          targetRoles: ['santri'],
          category: 'pembayaran',
          title: `Pembayaran ${jenisLabel} ${valid ? 'Lunas Terverifikasi' : 'Ditolak'}`,
          message: valid
            ? `Pembayaran ${jenisLabel} periode ${target.bulan} sebesar Rp ${target.jumlah.toLocaleString('id-ID')} telah diverifikasi LUNAS.`
            : `Pembayaran ${jenisLabel} periode ${target.bulan} DITOLAK. Alasan: ${catatan || 'Bukti transfer tidak valid'}. Silakan unggah ulang bukti yang benar.`,
          type: valid ? 'success' : 'error',
          eventDate: target.tglBayar,
          important: !valid,
          actionView: targetView,
          actionLabel: valid ? 'Lihat Riwayat Pembayaran' : 'Unggah Ulang Bukti',
          dedupeKey: `pay-verify-${id}-${status}-santri`,
        },
        {
          santriId: target.santriId,
          targetRoles: ['ortu'],
          category: 'pembayaran',
          title: `Status Pembayaran ${jenisLabel} Ananda ${target.santriNama}`,
          message: valid
            ? `Pembayaran ${jenisLabel} ananda ${target.santriNama} periode ${target.bulan} sebesar Rp ${target.jumlah.toLocaleString('id-ID')} telah resmi diverifikasi LUNAS.`
            : `Pembayaran ${jenisLabel} ananda ${target.santriNama} periode ${target.bulan} DITOLAK oleh bendahara (${catatan || 'Bukti tidak valid'}).`,
          type: valid ? 'success' : 'error',
          eventDate: target.tglBayar,
          important: !valid,
          actionView: targetView,
          actionLabel: 'Lihat Rincian Pembayaran',
          dedupeKey: `pay-verify-${id}-${status}-ortu`,
        }
      ]);
    }
  };

  // Kedisiplinan & Pelanggaran Santri
  const addPelanggaran = (record: Omit<PelanggaranRecord, 'id'>) => {
    if (!requireAdminGuard()) return;
    const id = `pel-${Date.now()}`;
    const newRecord: PelanggaranRecord = { id, ...record };
    setPelanggarans(prev => [newRecord, ...prev]);
    showToast(`Pelanggaran santri ${record.santriNama} (${record.poin} Poin) berhasil dicatat`, 'warning');

    // For s1 (David Febrianto), pelanggaran & sanksi notifications are automatically synced via useEffect
    if (record.santriId === 's1') return;

    const targetSantri = santris.find(s => s.id === record.santriId);
    const waliName = targetSantri?.waliName || 'Wali Santri';

    pushNotifikasis([
      {
        santriId: record.santriId,
        targetRoles: ['santri'],
        category: 'pelanggaran',
        title: `Pemberitahuan Pelanggaran & Sanksi (${record.poin} Poin)`,
        message: `Tercatat pelanggaran "${record.jenisPelanggaran}" pada ${record.tanggal}.${record.catatan ? ` Keterangan: ${record.catatan}` : ''}`,
        type: 'error',
        eventDate: record.tanggal,
        important: true,
        actionView: 'kedisiplinan',
        actionLabel: 'Lihat Detail Pelanggaran',
        sanksiInfo: `${record.bentukHukuman} (Status: Belum Selesai)`,
        dedupeKey: `pel-${id}-santri`,
      },
      {
        santriId: record.santriId,
        targetRoles: ['ortu'],
        category: 'pelanggaran',
        title: `Laporan Pelanggaran & Sanksi Ananda ${record.santriNama}`,
        message: `Ananda ${record.santriNama} tercatat melakukan pelanggaran "${record.jenisPelanggaran}" (+${record.poin} poin) pada ${record.tanggal}.${record.catatan ? ` Keterangan: ${record.catatan}` : ''}`,
        type: 'error',
        eventDate: record.tanggal,
        important: true,
        actionView: 'kedisiplinan',
        actionLabel: 'Lihat Detail Pelanggaran',
        sanksiInfo: `${record.bentukHukuman} (Status: Belum Selesai)`,
        dedupeKey: `pel-${id}-ortu`,
        suratPemberitahuan: {
          nomorSurat: `058/KDP-PPM/DT/${new Date().getFullYear()}`,
          perihal: 'Pemberitahuan Resmi Pelanggaran Tata Tertib & Sanksi Pembinaan',
          tanggalSurat: formatTodayDate(),
          penerima: `${waliName} (Wali Santri ${record.santriNama})`,
          santriNama: record.santriNama,
          kamar: record.kamar,
          sanksi: record.bentukHukuman,
          isiSurat: `Dengan hormat, kami informasikan kepada Bapak/Ibu ${waliName} bahwa ananda ${record.santriNama} (Kamar ${record.kamar}) pada tanggal ${record.tanggal} tercatat melakukan pelanggaran tata tertib pondok kategori ${record.kategori.toUpperCase()} berupa "${record.jenisPelanggaran}" (+${record.poin} poin).\n\nKeterangan: ${record.catatan || '-'}\n\nMohon dukungan Bapak/Ibu Wali Santri untuk turut membimbing ananda agar menaati tata tertib pondok pesantren.`,
        },
      }
    ]);
  };

  const updateStatusHukuman = (id: string, status: StatusHukuman, catatan?: string) => {
    if (!requireAdminGuard()) return;
    const target = pelanggarans.find(p => p.id === id);
    setPelanggarans(prev => prev.map(p => {
      if (p.id === id) {
        return {
          ...p,
          statusHukuman: status,
          catatan: catatan !== undefined ? catatan : p.catatan,
          tglSelesai: status === 'selesai' ? new Date().toISOString().substring(0, 10) : p.tglSelesai
        };
      }
      return p;
    }));
    showToast(`Status sanksi diubah menjadi: ${status.toUpperCase()}`, 'success');

    if (target && target.santriId !== 's1') {
      const statusLabel = status === 'selesai' ? 'Selesai Dilaksanakan' : status === 'proses' ? 'Sedang Dijalankan' : 'Belum Dikerjakan';
      const todayIso = new Date().toISOString().substring(0, 10);
      pushNotifikasis([
        {
          santriId: target.santriId,
          targetRoles: ['santri'],
          category: 'sanksi',
          title: `Pembaruan Status Sanksi: ${statusLabel}`,
          message: `Sanksi "${target.bentukHukuman}" atas pelanggaran "${target.jenisPelanggaran}" kini berstatus: ${statusLabel}.`,
          type: status === 'selesai' ? 'success' : 'warning',
          eventDate: todayIso,
          important: status !== 'selesai',
          actionView: 'kedisiplinan',
          actionLabel: 'Lihat Status Sanksi',
          sanksiInfo: `${target.bentukHukuman} (${statusLabel})`,
          dedupeKey: `sanksi-${id}-${status}-santri`,
        },
        {
          santriId: target.santriId,
          targetRoles: ['ortu'],
          category: 'sanksi',
          title: `Status Sanksi Ananda ${target.santriNama}: ${statusLabel}`,
          message: `Pelaksanaan sanksi "${target.bentukHukuman}" (alasan: ${target.jenisPelanggaran}) untuk ananda ${target.santriNama} kini berstatus: ${statusLabel}.`,
          type: status === 'selesai' ? 'success' : 'warning',
          eventDate: todayIso,
          important: status !== 'selesai',
          actionView: 'kedisiplinan',
          actionLabel: 'Lihat Detail Sanksi',
          sanksiInfo: `${target.bentukHukuman} (${statusLabel})`,
          dedupeKey: `sanksi-${id}-${status}-ortu`,
        }
      ]);
    }
  };

  const deletePelanggaran = (id: string) => {
    if (!requireAdminGuard()) return;
    setPelanggarans(prev => prev.filter(p => p.id !== id));
    showToast('Catatan pelanggaran santri telah dihapus', 'info');
  };

  // Kas Operasional Pesantren
  const addKasOperasional = (record: Omit<KasOperasional, 'id'>) => {
    if (!requireAdminGuard()) return;
    const id = `kas-${Date.now()}`;
    const newKas: KasOperasional = { id, ...record };
    setKasOperasionals(prev => [newKas, ...prev]);
    showToast(`Transaksi kas ${record.tipe === 'masuk' ? 'MASUK (Debit)' : 'KELUAR (Kredit)'} sebesar Rp ${record.nominal.toLocaleString('id-ID')} disimpan`, 'success');
  };

  const deleteKasOperasional = (id: string) => {
    if (!requireAdminGuard()) return;
    setKasOperasionals(prev => prev.filter(k => k.id !== id));
    showToast('Transaksi kas operasional telah dihapus', 'info');
  };

  const markNotifRead = (id: string) => {
    setNotifikasis(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const markAllNotifRead = () => {
    const visibleIds = new Set(visibleNotifikasis.map(n => n.id));
    setNotifikasis(prev => prev.map(n => visibleIds.has(n.id) ? { ...n, read: true } : n));
  };

  const dismissLoginPopup = (markRead: boolean = false) => {
    const unreadImportant = visibleNotifikasis.filter(n => !n.read && n.important);
    lastPopupDismissedRoleRef.current = `${role}:${unreadImportant.map(n => n.id).join(',')}`;
    if (markRead && unreadImportant.length > 0) {
      const idsToMark = new Set(unreadImportant.map(n => n.id));
      setNotifikasis(prev => prev.map(n => idsToMark.has(n.id) ? { ...n, read: true } : n));
    }
    setIsLoginNotifPopupOpen(false);
  };

  const resetDatabase = () => {
    if (!requireAdminGuard()) return;
    setSantris(INITIAL_SANTRI);
    setKegiatans(INITIAL_KEGIATAN);
    setAbsensis(INITIAL_ABSENSI);
    setPerizinans(INITIAL_PERIZINAN);
    setKeuangans(INITIAL_KEUANGAN);
    setPelanggarans(INITIAL_PELANGGARAN);
    setKasOperasionals(INITIAL_KAS_OPERASIONAL);
    setNotifikasis(INITIAL_NOTIFIKASIS);
    lastPopupDismissedRoleRef.current = null;
    showToast('Database direset ke data awal demo PPL (Kelompok 4)', 'warning');
  };

  const exportDatabaseJson = () => {
    const state = {
      santris,
      kegiatans,
      absensis,
      perizinans,
      keuangans,
      pelanggarans,
      kasOperasionals
    };
    return JSON.stringify(state, null, 2);
  };

  const importDatabaseJson = (jsonStr: string): boolean => {
    if (!requireAdminGuard()) return false;
    try {
      const data = JSON.parse(jsonStr);
      if (data.santris && Array.isArray(data.santris)) setSantris(data.santris);
      if (data.kegiatans && Array.isArray(data.kegiatans)) setKegiatans(data.kegiatans);
      if (data.absensis && Array.isArray(data.absensis)) setAbsensis(data.absensis);
      if (data.perizinans && Array.isArray(data.perizinans)) setPerizinans(data.perizinans);
      if (data.keuangans && Array.isArray(data.keuangans)) setKeuangans(data.keuangans);
      if (data.pelanggarans && Array.isArray(data.pelanggarans)) setPelanggarans(data.pelanggarans);
      if (data.kasOperasionals && Array.isArray(data.kasOperasionals)) setKasOperasionals(data.kasOperasionals);
      showToast('Database berhasil diimpor dari file JSON', 'success');
      return true;
    } catch (e) {
      showToast('Gagal mengimpor file JSON. Format tidak sesuai.', 'error');
      return false;
    }
  };

  const getMysqlSchemaSql = () => {
    return `-- ========================================================
-- SISTEM INFORMASI MANAJEMEN KEGIATAN & ADMINISTRASI SANTRI
-- DATABASE SCHEMA SIMULATOR (MySQL / MariaDB / phpMyAdmin)
-- Pondok Pesantren Mahasiswa Darut Thalibin Telang
-- ========================================================

CREATE DATABASE IF NOT EXISTS \`db_simkas_pondok\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE \`db_simkas_pondok\`;

-- 1. TABEL SANTRI
CREATE TABLE \`santri\` (
  \`id_santri\` VARCHAR(50) NOT NULL PRIMARY KEY,
  \`nis\` VARCHAR(20) NOT NULL UNIQUE,
  \`nama\` VARCHAR(100) NOT NULL,
  \`kamar\` VARCHAR(10) NOT NULL,
  \`angkatan\` INT(4) NOT NULL,
  \`tempat_lahir\` VARCHAR(50) NOT NULL,
  \`tanggal_lahir\` DATE NOT NULL,
  \`no_hp\` VARCHAR(20) NOT NULL,
  \`wali_nama\` VARCHAR(100) NOT NULL,
  \`wali_hp\` VARCHAR(20) NOT NULL,
  \`status_aktif\` TINYINT(1) DEFAULT 1,
  \`fakultas_utm\` VARCHAR(100) NOT NULL,
  \`prodi_utm\` VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. TABEL KEGIATAN
CREATE TABLE \`kegiatan\` (
  \`id_kegiatan\` VARCHAR(50) NOT NULL PRIMARY KEY,
  \`nama_kegiatan\` VARCHAR(150) NOT NULL,
  \`hari\` VARCHAR(30) NOT NULL,
  \`waktu\` VARCHAR(30) NOT NULL,
  \`durasi\` VARCHAR(30) NOT NULL,
  \`tempat\` VARCHAR(100) NOT NULL,
  \`pengampu\` VARCHAR(100) NOT NULL,
  \`is_wajib\` TINYINT(1) DEFAULT 1,
  \`kategori\` ENUM('jamaah','kajian','khidmah','lainnya') NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. TABEL ABSENSI
CREATE TABLE \`absensi\` (
  \`id_absensi\` VARCHAR(50) NOT NULL PRIMARY KEY,
  \`id_kegiatan\` VARCHAR(50) NOT NULL,
  \`id_santri\` VARCHAR(50) NOT NULL,
  \`tanggal\` DATE NOT NULL,
  \`status\` ENUM('hadir','izin','sakit','alpha') NOT NULL,
  \`keterangan\` VARCHAR(255) NULL,
  \`dicatat_oleh\` VARCHAR(50) NOT NULL,
  \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (\`id_kegiatan\`) REFERENCES \`kegiatan\`(\`id_kegiatan\`) ON DELETE CASCADE,
  FOREIGN KEY (\`id_santri\`) REFERENCES \`santri\`(\`id_santri\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. TABEL PERIZINAN
CREATE TABLE \`perizinan\` (
  \`id_izin\` VARCHAR(50) NOT NULL PRIMARY KEY,
  \`id_santri\` VARCHAR(50) NOT NULL,
  \`jenis\` ENUM('keluar','pulang') NOT NULL,
  \`tgl_berangkat\` DATE NOT NULL,
  \`tgl_kembali\` DATE NOT NULL,
  \`alasan\` TEXT NOT NULL,
  \`status\` ENUM('pending','disetujui','ditolak') DEFAULT 'pending',
  \`catatan_admin\` VARCHAR(255) NULL,
  \`diverifikasi_oleh\` VARCHAR(100) NULL,
  \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (\`id_santri\`) REFERENCES \`santri\`(\`id_santri\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. TABEL KEUANGAN (PEMBAYARAN)
CREATE TABLE \`keuangan\` (
  \`id_bayar\` VARCHAR(50) NOT NULL PRIMARY KEY,
  \`id_santri\` VARCHAR(50) NOT NULL,
  \`jenis\` ENUM('spp','uang_makan','donasi','daftar_ulang') NOT NULL,
  \`bulan_tagihan\` VARCHAR(30) NOT NULL,
  \`jumlah\` DECIMAL(12,2) NOT NULL,
  \`tgl_bayar\` DATE NOT NULL,
  \`file_bukti\` VARCHAR(255) NOT NULL,
  \`status\` ENUM('pending','lunas','gagal') DEFAULT 'pending',
  \`verifikator\` VARCHAR(100) NULL,
  \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (\`id_santri\`) REFERENCES \`santri\`(\`id_santri\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. TABEL PELANGGARAN & KEDISIPLINAN
CREATE TABLE \`pelanggaran\` (
  \`id_pelanggaran\` VARCHAR(50) NOT NULL PRIMARY KEY,
  \`id_santri\` VARCHAR(50) NOT NULL,
  \`jenis_pelanggaran\` VARCHAR(150) NOT NULL,
  \`kategori\` ENUM('ringan','sedang','berat') NOT NULL,
  \`poin\` INT(3) NOT NULL,
  \`tanggal\` DATE NOT NULL,
  \`bentuk_hukuman\` TEXT NOT NULL,
  \`status_hukuman\` ENUM('belum','proses','selesai') DEFAULT 'belum',
  \`catatan\` TEXT NULL,
  \`dicatat_oleh\` VARCHAR(100) NOT NULL,
  \`tgl_selesai\` DATE NULL,
  \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (\`id_santri\`) REFERENCES \`santri\`(\`id_santri\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. TABEL BUKU KAS OPERASIONAL PESANTREN
CREATE TABLE \`kas_operasional\` (
  \`id_kas\` VARCHAR(50) NOT NULL PRIMARY KEY,
  \`tanggal\` DATE NOT NULL,
  \`tipe\` ENUM('masuk','keluar') NOT NULL,
  \`kategori\` VARCHAR(50) NOT NULL,
  \`nominal\` DECIMAL(14,2) NOT NULL,
  \`keterangan\` TEXT NOT NULL,
  \`penanggung_jawab\` VARCHAR(100) NOT NULL,
  \`nomor_bukti\` VARCHAR(50) NULL,
  \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- INSERT DATA CONTOH KELOMPOK 4 UTM
INSERT INTO \`santri\` (\`id_santri\`, \`nis\`, \`nama\`, \`kamar\`, \`angkatan\`, \`tempat_lahir\`, \`tanggal_lahir\`, \`no_hp\`, \`wali_nama\`, \`wali_hp\`, \`fakultas_utm\`, \`prodi_utm\`) VALUES
('s1', '230411100062', 'David Febrianto', 'A-01', 2023, 'Sampang', '2005-08-21', '081234567890', 'Bpk. Rahmat', '082133445566', 'Fakultas Teknik', 'Teknik Informatika'),
('s2', '240411100050', 'Moh. Yusuf Ardiansyah', 'A-02', 2024, 'Bangkalan', '2006-03-12', '081298765432', 'Bpk. Ardiansyah', '082177889900', 'Fakultas Teknik', 'Teknik Informatika'),
('s3', '240411100058', 'Sulhan Humaidi', 'B-01', 2024, 'Pamekasan', '2006-05-18', '085712345678', 'Bpk. Humaidi', '085799887766', 'Fakultas Teknik', 'Teknik Informatika'),
('s4', '240411100200', 'Anas', 'B-02', 2024, 'Sumenep', '2006-07-22', '081344556677', 'Bpk. Mansur', '081322334455', 'Fakultas Teknik', 'Teknik Informatika'),
('s5', '240411100167', 'Yoga Andrian Febriyanto', 'C-01', 2024, 'Gresik', '2006-09-14', '081988776655', 'Bpk. Febriyanto', '081911223344', 'Fakultas Teknik', 'Teknik Informatika');
`;
  };

  return (
    <SimkasContext.Provider value={{
      portalScope,
      role,
      currentUser,
      santris,
      kegiatans,
      absensis,
      perizinans,
      keuangans,
      pelanggarans,
      kasOperasionals,
      notifikasis,
      visibleNotifikasis,
      isLoginNotifPopupOpen,
      setIsLoginNotifPopupOpen,
      selectedNotifForDetail,
      setSelectedNotifForDetail,
      toasts,
      currentView,
      isDbModalOpen,
      isLoginModalOpen,
      isLoggedIn,
      failedLoginAttempts,
      lockoutUntil,
      loginError,
      setRole,
      setCurrentView,
      setIsDbModalOpen,
      setIsLoginModalOpen,
      login,
      logout,
      showToast,
      addSantri,
      updateSantri,
      deleteSantri,
      addAbsensi,
      quickScanRFID,
      submitIzin,
      verifyIzin,
      submitPembayaran,
      verifyPembayaran,
      addPelanggaran,
      updateStatusHukuman,
      deletePelanggaran,
      addKasOperasional,
      deleteKasOperasional,
      markNotifRead,
      markAllNotifRead,
      dismissLoginPopup,
      resetDatabase,
      importDatabaseJson,
      exportDatabaseJson,
      getMysqlSchemaSql
    }}>
      {children}
    </SimkasContext.Provider>
  );
};

export const useSimkas = () => {
  const context = useContext(SimkasContext);
  if (!context) throw new Error('useSimkas must be used within SimkasProvider');
  return context;
};
