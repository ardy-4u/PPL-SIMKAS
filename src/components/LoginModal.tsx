import React, { useEffect, useState } from 'react';
import { useSimkas } from '../context/SimkasContext';
import { Role } from '../types/simkas';
import { Lock, Mail, ArrowRight, ShieldCheck, AlertTriangle, ArrowLeft } from 'lucide-react';

export const LoginModal: React.FC = () => {
  const {
    portalScope,
    isLoginModalOpen,
    setIsLoginModalOpen,
    isLoggedIn,
    login,
    lockoutUntil,
    loginError,
  } = useSimkas();

  const [selectedRole, setSelectedRole] = useState<'santri' | 'ortu'>('santri');
  const [emailInput, setEmailInput] = useState<string>(() =>
    portalScope === 'pengurus' ? '' : 'david@santri.darutthalibin.id'
  );
  const [passwordInput, setPasswordInput] = useState<string>(() =>
    portalScope === 'pengurus' ? '' : 'santri123'
  );
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  useEffect(() => {
    if (portalScope === 'pengurus') {
      setEmailInput('');
      setPasswordInput('');
    } else if (portalScope === 'user') {
      setSelectedRole('santri');
      setEmailInput('david@santri.darutthalibin.id');
      setPasswordInput('santri123');
    }
  }, [portalScope]);

  useEffect(() => {
    if (!lockoutUntil) {
      setRemainingSeconds(0);
      return;
    }

    const updateCountdown = () => {
      const diff = Math.ceil((lockoutUntil - Date.now()) / 1000);
      setRemainingSeconds(diff > 0 ? diff : 0);
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 500);
    return () => clearInterval(timer);
  }, [lockoutUntil]);

  if (!isLoginModalOpen && isLoggedIn) return null;
  if (portalScope === 'unknown') return null;

  const isLocked = remainingSeconds > 0;

  const handleQuickSelect = (r: Extract<Role, 'santri' | 'ortu'>) => {
    setSelectedRole(r);
    if (r === 'santri') {
      setEmailInput('david@santri.darutthalibin.id');
      setPasswordInput('santri123');
    } else {
      setEmailInput('rahmat.wali@gmail.com');
      setPasswordInput('ortu123');
    }
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    login(emailInput, passwordInput);
  };

  if (portalScope === 'pengurus') {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 animate-fadeIn">
        <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-800/40 animate-scaleUp">
          <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 p-6 text-white text-center relative">
            {isLoggedIn && (
              <button
                onClick={() => setIsLoginModalOpen(false)}
                className="absolute top-4 right-4 text-white/70 hover:text-white bg-white/10 hover:bg-white/20 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition"
              >
                ✕
              </button>
            )}

            <div className="w-16 h-16 bg-emerald-500/15 border border-emerald-400/30 rounded-2xl mx-auto flex items-center justify-center text-emerald-300 shadow-xl mb-3">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <span className="inline-block text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 mb-2">
              Akses Internal Terbatas
            </span>
            <h2 className="text-xl font-bold">Portal Khusus Pengurus</h2>
            <p className="text-xs text-slate-300 mt-1">
              SIMKAS &bull; Pondok Pesantren Mahasiswa Darut Thalibin
            </p>
          </div>

          <div className="p-6">
            {(loginError || isLocked) && (
              <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    {isLocked
                      ? `Login dikunci sementara (${remainingSeconds} detik)`
                      : 'Autentikasi Gagal'}
                  </p>
                  {loginError && <p className="text-[11px] mt-0.5">{loginError}</p>}
                </div>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                  Email Pengurus / Admin
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    disabled={isLocked}
                    autoComplete="username"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="nama@domain.ac.id"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 text-slate-800 border border-slate-200 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                  Kata Sandi Pengurus
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    disabled={isLocked}
                    autoComplete="current-password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 text-slate-800 border border-slate-200 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition disabled:opacity-60"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLocked}
                className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white font-bold py-3 px-4 rounded-xl text-xs shadow-lg transition"
              >
                <span>{isLocked ? `Tunggu ${remainingSeconds} detik...` : 'Verifikasi & Masuk Pengurus'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <a
                href="/dashboard.html"
                className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-emerald-700 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Beranda Pondok</span>
              </a>
              <span className="text-[10px] text-slate-400">Proteksi Brute-Force Aktif</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900/90 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-100 animate-scaleUp">
        <div className="bg-gradient-to-br from-emerald-700 via-emerald-800 to-teal-900 p-6 text-white text-center relative">
          {isLoggedIn && (
            <button
              onClick={() => setIsLoginModalOpen(false)}
              className="absolute top-4 right-4 text-white/70 hover:text-white bg-white/10 hover:bg-white/20 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition"
            >
              ✕
            </button>
          )}

          <div className="w-16 h-16 bg-white rounded-2xl mx-auto flex items-center justify-center text-emerald-800 font-black text-2xl shadow-xl mb-3">
            DT
          </div>
          <h2 className="text-xl font-bold">Portal Santri &amp; Wali Santri</h2>
          <p className="text-xs text-emerald-100/80 mt-1">
            Pondok Pesantren Mahasiswa Darut Thalibin Telang
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 text-center">
            Pilih Peran Portal
          </p>

          <div className="grid grid-cols-2 gap-3 mb-6">
            <button
              type="button"
              onClick={() => handleQuickSelect('santri')}
              className={`p-3 rounded-2xl border text-center transition ${
                selectedRole === 'santri'
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-800 font-bold ring-2 ring-emerald-500/20'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-semibold'
              }`}
            >
              <span className="text-xl block mb-1">👳‍♂️</span>
              <span className="text-xs block">Santri</span>
            </button>

            <button
              type="button"
              onClick={() => handleQuickSelect('ortu')}
              className={`p-3 rounded-2xl border text-center transition ${
                selectedRole === 'ortu'
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-800 font-bold ring-2 ring-emerald-500/20'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-semibold'
              }`}
            >
              <span className="text-xl block mb-1">👥</span>
              <span className="text-xs block">Wali Santri</span>
            </button>
          </div>

          {(loginError || isLocked) && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <p className="font-semibold">
                {isLocked
                  ? `Terlalu banyak percobaan gagal. Tunggu ${remainingSeconds} detik.`
                  : loginError}
              </p>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1.5">Alamat Email Pengguna</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  required
                  disabled={isLocked}
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="user@pondok.id"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 text-slate-800 border border-slate-200 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1.5">Kata Sandi (Password)</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                <input
                  type="password"
                  required
                  disabled={isLocked}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 text-slate-800 border border-slate-200 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition disabled:opacity-60"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLocked}
              className="w-full flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white font-bold py-3 px-4 rounded-xl text-xs shadow-lg shadow-emerald-700/25 transition"
            >
              <span>{isLocked ? `Tunggu ${remainingSeconds} detik...` : 'Autentikasi & Masuk'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-5 p-3.5 bg-slate-50 rounded-2xl border border-slate-100 text-left space-y-2">
            <p className="text-[11px] font-extrabold text-slate-700">🔐 Akun Demo Santri &amp; Wali Santri:</p>
            <div className="space-y-1 text-[11px] text-slate-600 font-medium bg-white p-2.5 rounded-xl border border-slate-200">
              <div>👳‍♂️ <strong className="text-slate-900">Santri:</strong> <code className="bg-slate-100 px-1 py-0.5 rounded text-emerald-800">david@santri.darutthalibin.id</code> (Pass: <code className="font-bold text-slate-800">santri123</code>)</div>
              <div>👥 <strong className="text-slate-900">Wali:</strong> <code className="bg-slate-100 px-1 py-0.5 rounded text-emerald-800">rahmat.wali@gmail.com</code> (Pass: <code className="font-bold text-slate-800">ortu123</code>)</div>
            </div>
            <div className="pt-1 flex items-center justify-between text-[10px] text-slate-400">
              <a href="/dashboard.html" className="font-semibold text-emerald-700 hover:underline">
                ← Kembali ke Beranda
              </a>
              <span>Akses khusus Santri &amp; Wali</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
