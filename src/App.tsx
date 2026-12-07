import React, { useState } from 'react';
import { SimkasProvider, useSimkas } from './context/SimkasContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { LoginModal } from './components/LoginModal';
import { DatabaseModal } from './components/DatabaseModal';
import { ToastContainer } from './components/ToastContainer';
import { NotificationModals } from './components/NotificationModals';
import { DashboardView } from './views/DashboardView';
import { SantriDataView } from './views/SantriDataView';
import { KegiatanView } from './views/KegiatanView';
import { PerizinanView } from './views/PerizinanView';
import { LaporanView } from './views/LaporanView';
import { ProfilSantriView } from './views/ProfilSantriView';
import { KedisiplinanView } from './views/KedisiplinanView';
import { KasOperasionalView } from './views/KasOperasionalView';
import { SppView } from './views/SppView';
import { KasSantriView } from './views/KasSantriView';

const UnknownPortalView: React.FC = () => (
  <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
    <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-8 text-center border border-slate-200">
      <div className="w-14 h-14 bg-rose-100 text-rose-700 rounded-2xl mx-auto flex items-center justify-center font-black text-2xl mb-4">
        404
      </div>
      <h1 className="text-xl font-extrabold text-slate-900">Halaman Tidak Ditemukan</h1>
      <p className="text-xs text-slate-600 mt-2 leading-relaxed">
        URL yang Anda tuju tidak tersedia atau tidak memiliki izin akses pada portal SIMKAS.
      </p>
      <div className="mt-6 flex flex-col sm:flex-row gap-2.5 justify-center">
        <a
          href="/portal"
          className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition"
        >
          Portal Santri &amp; Wali
        </a>
        <a
          href="/dashboard.html"
          className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition"
        >
          Beranda Pondok
        </a>
      </div>
    </div>
  </div>
);

const MainLayout: React.FC = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { currentView, role, portalScope, isLoggedIn } = useSimkas();

  const toggleMobileMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen);

  if (portalScope === 'unknown') {
    return (
      <>
        <UnknownPortalView />
        <ToastContainer />
      </>
    );
  }

  if (!isLoggedIn) {
    return (
      <>
        <LoginModal />
        <ToastContainer />
      </>
    );
  }

  const isAdminSession = role === 'admin' && portalScope === 'pengurus';

  const renderActiveView = () => {
    switch (currentView) {
      case 'dashboard':
        return <DashboardView />;
      case 'santris':
        return isAdminSession ? <SantriDataView /> : <DashboardView />;
      case 'kegiatan':
        return role === 'ortu' ? <DashboardView /> : <KegiatanView />;
      case 'perizinan':
        return <PerizinanView />;
      case 'spp':
      case 'keuangan':
        return <SppView />;
      case 'kas-santri':
        return <KasSantriView />;
      case 'kedisiplinan':
        return <KedisiplinanView />;
      case 'kas-operasional':
        return isAdminSession ? <KasOperasionalView /> : <DashboardView />;
      case 'laporan':
        return isAdminSession ? <LaporanView /> : <DashboardView />;
      case 'profil':
        return role === 'santri' ? <ProfilSantriView /> : <DashboardView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="flex h-screen bg-slate-50 text-slate-800 overflow-hidden font-sans">
      <Sidebar isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header toggleMobileMenu={toggleMobileMenu} />

        <main className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-50/60">
          <div className="max-w-7xl mx-auto pb-12">
            {renderActiveView()}
          </div>
        </main>
      </div>

      <LoginModal />
      <NotificationModals />
      {isAdminSession && <DatabaseModal />}
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <SimkasProvider>
      <MainLayout />
    </SimkasProvider>
  );
}
