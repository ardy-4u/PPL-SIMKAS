import React from 'react';
import { useSimkas } from '../context/SimkasContext';
import { Notifikasi } from '../types/simkas';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Calendar,
  CheckCheck,
  FileText,
  Printer,
  Scale,
  X,
} from 'lucide-react';

export const NotificationModals: React.FC = () => {
  const {
    role,
    visibleNotifikasis,
    isLoginNotifPopupOpen,
    dismissLoginPopup,
    selectedNotifForDetail,
    setSelectedNotifForDetail,
    markNotifRead,
    setCurrentView,
  } = useSimkas();

  const unreadImportant = visibleNotifikasis.filter((n) => !n.read && n.important);

  const handleOpenDetailFromPopup = (notif: Notifikasi) => {
    markNotifRead(notif.id);
    dismissLoginPopup(false);
    setSelectedNotifForDetail(notif);
  };

  const handleNavigateFromNotif = (notif: Notifikasi) => {
    markNotifRead(notif.id);
    dismissLoginPopup(false);
    setSelectedNotifForDetail(null);
    if (notif.actionView) {
      setCurrentView(notif.actionView);
    }
  };

  const handlePrintSurat = () => {
    window.print();
  };

  return (
    <>
      {/* 1. Pop-up Notifikasi Otomatis Saat Login */}
      {isLoginNotifPopupOpen && unreadImportant.length > 0 && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 animate-scaleUp flex flex-col max-h-[90vh]">
            {/* Header Popup */}
            <div className="bg-gradient-to-r from-rose-700 via-rose-800 to-amber-800 p-5 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-xs flex items-center justify-center border border-white/20">
                  <BellRing className="w-6 h-6 text-amber-200" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-200 block">
                    Pemberitahuan Penting ({unreadImportant.length})
                  </span>
                  <h3 className="text-base sm:text-lg font-extrabold leading-tight">
                    {role === 'ortu'
                      ? 'Informasi Resmi untuk Wali Santri'
                      : role === 'santri'
                      ? 'Peringatan & Pemberitahuan Santri'
                      : 'Menunggu Persetujuan Pengurus'}
                  </h3>
                </div>
              </div>
              <button
                onClick={() => dismissLoginPopup(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
                title="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body List */}
            <div className="p-5 overflow-y-auto space-y-4 bg-slate-50/70">
              <p className="text-xs text-slate-600 leading-relaxed">
                {role === 'ortu'
                  ? 'Berikut adalah ringkasan pemberitahuan penting terkait pembayaran, kedisiplinan, atau sanksi ananda David Febrianto yang perlu perhatian Bapak/Ibu Wali Santri:'
                  : 'Anda memiliki pemberitahuan penting yang belum dibaca atau belum ditindaklanjuti:'}
              </p>

              {unreadImportant.map((n) => (
                <div
                  key={n.id}
                  className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          n.type === 'error'
                            ? 'bg-rose-100 text-rose-800 border border-rose-200'
                            : 'bg-amber-100 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {n.category}
                      </span>
                      {n.eventDate && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-semibold">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {n.eventDate}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 font-medium shrink-0">
                      {n.timestamp}
                    </span>
                  </div>

                  <div>
                    <h4 className="font-extrabold text-sm text-slate-900">{n.title}</h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.message}</p>
                  </div>

                  {n.sanksiInfo && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5">
                      <Scale className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div className="text-xs text-rose-900">
                        <span className="font-extrabold block text-[11px] uppercase tracking-wide text-rose-700">
                          Informasi Sanksi / Tindak Lanjut
                        </span>
                        <span className="font-medium leading-relaxed">{n.sanksiInfo}</span>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    {n.suratPemberitahuan && (
                      <button
                        onClick={() => handleOpenDetailFromPopup(n)}
                        className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex items-center gap-1.5 transition"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Surat Pemberitahuan Resmi</span>
                      </button>
                    )}
                    <button
                      onClick={() => handleNavigateFromNotif(n)}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
                    >
                      <span>{n.actionLabel || 'Lihat Detail'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="p-4 bg-white border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
              <p className="text-[11px] text-slate-500">
                Notifikasi yang belum dibaca tetap tersimpan di ikon lonceng pojok kanan atas.
              </p>
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  onClick={() => dismissLoginPopup(true)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Tandai Dibaca</span>
                </button>
                <button
                  onClick={() => dismissLoginPopup(false)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Modal Detail Notifikasi & Surat Pemberitahuan Resmi */}
      {selectedNotifForDetail && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full overflow-hidden border border-slate-200 animate-scaleUp flex flex-col max-h-[90vh]">
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                {selectedNotifForDetail.suratPemberitahuan ? (
                  <FileText className="w-5 h-5 text-amber-400" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-emerald-400" />
                )}
                <div>
                  <span className="text-[10px] uppercase tracking-widest text-slate-400 font-bold block">
                    Detail Notifikasi · {selectedNotifForDetail.category}
                  </span>
                  <h3 className="font-extrabold text-sm sm:text-base leading-tight">
                    {selectedNotifForDetail.title}
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setSelectedNotifForDetail(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {selectedNotifForDetail.eventDate && (
                <div className="flex items-center justify-between text-xs text-slate-500 bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    Tanggal / Periode: <strong className="text-slate-800">{selectedNotifForDetail.eventDate}</strong>
                  </span>
                  <span className="text-[11px]">{selectedNotifForDetail.timestamp}</span>
                </div>
              )}

              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {selectedNotifForDetail.message}
              </p>

              {selectedNotifForDetail.sanksiInfo && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-900 space-y-1">
                  <span className="font-extrabold text-rose-700 uppercase text-[10px] block">
                    Sanksi & Konsekuensi
                  </span>
                  <p className="font-semibold leading-relaxed">{selectedNotifForDetail.sanksiInfo}</p>
                </div>
              )}

              {/* Surat Pemberitahuan Resmi */}
              {selectedNotifForDetail.suratPemberitahuan && (
                <div className="border-2 border-slate-300 rounded-2xl p-5 bg-white space-y-4 shadow-inner">
                  <div className="text-center border-b-2 border-slate-800 pb-3">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-800">
                      Yayasan Pondok Pesantren Mahasiswa
                    </p>
                    <h4 className="text-sm font-black text-slate-900 uppercase">
                      Darut Thalibin Telang · Bangkalan
                    </h4>
                    <p className="text-[10px] text-slate-500">
                      Jl. Raya Telang, Kamal, Kab. Bangkalan, Jawa Timur
                    </p>
                  </div>

                  <div className="text-xs space-y-1 text-slate-700">
                    <div className="flex justify-between">
                      <span>Nomor: <strong>{selectedNotifForDetail.suratPemberitahuan.nomorSurat}</strong></span>
                      <span>{selectedNotifForDetail.suratPemberitahuan.tanggalSurat}</span>
                    </div>
                    <p>Perihal: <strong>{selectedNotifForDetail.suratPemberitahuan.perihal}</strong></p>
                    <p>Kepada Yth: <strong>{selectedNotifForDetail.suratPemberitahuan.penerima}</strong></p>
                  </div>

                  <div className="text-xs text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    {selectedNotifForDetail.suratPemberitahuan.isiSurat}
                  </div>

                  {selectedNotifForDetail.suratPemberitahuan.sanksi && (
                    <div className="text-xs bg-amber-50 border border-amber-200 p-3 rounded-xl text-amber-900">
                      <strong>Keterangan Sanksi:</strong> {selectedNotifForDetail.suratPemberitahuan.sanksi}
                    </div>
                  )}

                  <div className="flex justify-end pt-2">
                    <div className="text-center text-[11px] text-slate-700">
                      <p>Mengetahui,</p>
                      <p className="font-bold">Pengurus PPM Darut Thalibin</p>
                      <p className="mt-6 underline font-extrabold">Achmad Jauhari S.T., M.Kom</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2 shrink-0">
              {selectedNotifForDetail.suratPemberitahuan && (
                <button
                  onClick={handlePrintSurat}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Surat</span>
                </button>
              )}
              {selectedNotifForDetail.actionView && (
                <button
                  onClick={() => handleNavigateFromNotif(selectedNotifForDetail)}
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
                >
                  <span>{selectedNotifForDetail.actionLabel || 'Buka Halaman Terkait'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={() => setSelectedNotifForDetail(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
