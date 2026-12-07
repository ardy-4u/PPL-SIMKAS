import React, { useState, useRef, useEffect } from 'react';
import { useSimkas } from '../context/SimkasContext';
import { NotifCategory, Notifikasi } from '../types/simkas';
import { Bell, Database, Menu, LogOut, CheckCheck, FileText, ArrowRight, CreditCard, ShieldAlert, Scale, Info } from 'lucide-react';

interface HeaderProps {
  toggleMobileMenu: () => void;
}

const USER_CATEGORY_TABS: Array<{ id: 'all' | NotifCategory; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'pembayaran', label: 'Pembayaran' },
  { id: 'pelanggaran', label: 'Pelanggaran' },
  { id: 'sanksi', label: 'Sanksi' },
  { id: 'perizinan', label: 'Perizinan' },
];

const ADMIN_CATEGORY_TABS: Array<{ id: 'all' | NotifCategory; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'pembayaran', label: 'Pembayaran' },
  { id: 'perizinan', label: 'Perizinan' },
];

function getCategoryMeta(category: NotifCategory) {
  switch (category) {
    case 'pembayaran':
      return { label: 'Pembayaran', icon: CreditCard, badgeClass: 'bg-amber-100 text-amber-800' };
    case 'pelanggaran':
      return { label: 'Pelanggaran', icon: ShieldAlert, badgeClass: 'bg-rose-100 text-rose-800' };
    case 'sanksi':
      return { label: 'Sanksi', icon: Scale, badgeClass: 'bg-purple-100 text-purple-800' };
    case 'perizinan':
      return { label: 'Perizinan', icon: FileText, badgeClass: 'bg-blue-100 text-blue-800' };
    default:
      return { label: 'Sistem', icon: Info, badgeClass: 'bg-slate-100 text-slate-700' };
  }
}

export const Header: React.FC<HeaderProps> = ({ toggleMobileMenu }) => {
  const {
    role,
    currentUser,
    visibleNotifikasis,
    markNotifRead,
    markAllNotifRead,
    setCurrentView,
    setSelectedNotifForDetail,
    setIsDbModalOpen,
    logout
  } = useSimkas();
  const [showNotif, setShowNotif] = useState(false);
  const [activeCategory, setActiveCategory] = useState<'all' | NotifCategory>('all');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const unreadCount = visibleNotifikasis.filter(n => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowNotif(false);
      }
    };
    if (showNotif) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showNotif]);

  useEffect(() => {
    setActiveCategory('all');
  }, [role]);

  const categoryTabs = role === 'admin' ? ADMIN_CATEGORY_TABS : USER_CATEGORY_TABS;

  const filteredNotifs = visibleNotifikasis.filter((n) => {
    if (activeCategory === 'all') return true;
    return n.category === activeCategory;
  });

  const handleNotifClick = (notif: Notifikasi) => {
    markNotifRead(notif.id);
    setShowNotif(false);
    setSelectedNotifForDetail(notif);
  };

  const handleQuickNavigate = (e: React.MouseEvent, notif: Notifikasi) => {
    e.stopPropagation();
    markNotifRead(notif.id);
    setShowNotif(false);
    if (notif.actionView) {
      setCurrentView(notif.actionView);
    }
  };

  return (
    <header className="bg-white border-b border-slate-200 h-16 shrink-0 flex items-center justify-between px-4 lg:px-8 z-20 sticky top-0 shadow-sm/50">
      <div className="flex items-center gap-3">
        <button 
          onClick={toggleMobileMenu} 
          className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-xl transition"
        >
          <Menu className="w-5 h-5" />
        </button>
        
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-emerald-700 rounded-xl flex items-center justify-center text-white font-bold shadow-md shadow-emerald-700/20">
            <span className="text-lg">DT</span>
          </div>
          <div>
            <h1 className="font-bold text-slate-800 text-sm md:text-base leading-tight flex items-center gap-1.5">
              <span>SIMKAS</span>
              <span className="hidden md:inline-block text-[11px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">Darut Thalibin Telang</span>
            </h1>
            <p className="text-[11px] text-slate-500 font-medium">Bangkalan, Madura</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 md:gap-4">
        {/* Simulasi MySQL / DB Center (Khusus Pengurus) */}
        {role === 'admin' && (
          <button
            onClick={() => setIsDbModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-sm transition"
            title="Pusat Database & SQL Simulator"
          >
            <Database className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">MySQL / DB Center</span>
          </button>
        )}

        {/* Notifikasi Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setShowNotif(!showNotif)}
            className="p-2 text-slate-600 hover:bg-slate-100 rounded-xl transition relative"
            title="Notifikasi"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-rose-600 text-white text-[10px] font-extrabold rounded-full ring-2 ring-white flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {showNotif && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 py-3 px-4 z-50 animate-slideDown">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-2.5">
                <div>
                  <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                    <span>Notifikasi</span>
                    {unreadCount > 0 && (
                      <span className="text-[10px] bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full font-extrabold">
                        {unreadCount} Baru
                      </span>
                    )}
                  </h3>
                  <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                    {role === 'admin' ? 'Menunggu Persetujuan Pengurus' : role === 'santri' ? 'Notifikasi Santri' : 'Notifikasi Wali Santri'}
                  </p>
                </div>

                {unreadCount > 0 && (
                  <button
                    onClick={markAllNotifRead}
                    className="text-[11px] text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-emerald-50 transition"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Tandai Dibaca</span>
                  </button>
                )}
              </div>

              {/* Filter Kategori */}
              <div className="flex gap-1 overflow-x-auto pb-2 mb-2 border-b border-slate-100 no-scrollbar">
                {categoryTabs.map((tab) => {
                  const count = tab.id === 'all'
                    ? visibleNotifikasis.length
                    : visibleNotifikasis.filter(n => n.category === tab.id).length;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveCategory(tab.id)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition flex items-center gap-1 ${
                        activeCategory === tab.id
                          ? 'bg-emerald-700 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className={`px-1 rounded text-[9px] ${activeCategory === tab.id ? 'bg-white/20 text-white' : 'bg-white text-slate-500'}`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Daftar Notifikasi */}
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {filteredNotifs.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 font-medium">
                    Belum ada notifikasi pada kategori ini.
                  </div>
                ) : (
                  filteredNotifs.map((n) => {
                    const meta = getCategoryMeta(n.category);
                    const CatIcon = meta.icon;
                    return (
                      <div
                        key={n.id}
                        onClick={() => handleNotifClick(n)}
                        className={`p-3 rounded-xl border transition cursor-pointer ${
                          !n.read
                            ? 'bg-emerald-50/50 border-emerald-200 hover:bg-emerald-50'
                            : 'bg-white border-slate-100 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${meta.badgeClass}`}>
                              <CatIcon className="w-3 h-3" />
                              {meta.label}
                            </span>
                            {!n.read && (
                              <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" title="Belum dibaca" />
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0 font-medium">{n.timestamp}</span>
                        </div>

                        <p className={`text-xs leading-snug ${!n.read ? 'font-extrabold text-slate-900' : 'font-semibold text-slate-700'}`}>
                          {n.title}
                        </p>
                        <p className="text-[11px] text-slate-600 mt-1 leading-relaxed line-clamp-2">{n.message}</p>

                        {n.sanksiInfo && (
                          <div className="mt-1.5 px-2 py-1 bg-rose-50 border border-rose-100 rounded-lg text-[10px] text-rose-800 font-semibold">
                            ⚠️ {n.sanksiInfo}
                          </div>
                        )}

                        <div className="mt-2 flex items-center justify-between text-[10px]">
                          <span className={`font-bold ${!n.read ? 'text-rose-600' : 'text-slate-400'}`}>
                            {!n.read ? '● Belum dibaca' : '✓ Sudah dibaca'}
                          </span>
                          {n.actionView && (
                            <button
                              onClick={(e) => handleQuickNavigate(e, n)}
                              className="text-emerald-700 hover:text-emerald-900 font-bold inline-flex items-center gap-0.5"
                            >
                              <span>{n.actionLabel || 'Buka Detail'}</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Ganti Akun / Info Portal Button */}
        <div className="flex items-center gap-3 pl-2 border-l border-slate-200">
          <div className="flex items-center gap-2 text-slate-700">
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-8 h-8 rounded-full object-cover ring-2 ring-emerald-500/20 shadow-xs"
            />
            <div className="text-left hidden xl:block">
              <p className="text-xs font-bold text-slate-800 leading-none truncate max-w-[130px]">{currentUser.name.split(' ')[0]}</p>
              <p className="text-[10px] text-slate-500 mt-0.5 capitalize font-medium">{role === 'admin' ? 'Pengurus' : role === 'santri' ? 'Santri' : 'Wali Santri'}</p>
            </div>
          </div>

          <button
            onClick={logout}
            className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition flex items-center gap-1.5 font-bold text-xs"
            title="Keluar dari Akun"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>
    </header>
  );
};
