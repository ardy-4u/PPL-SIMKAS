import { Keuangan, Notifikasi, PelanggaranRecord, Perizinan, Role, Santri } from '../types/simkas';

const MONTH_INDEX_MAP: Record<string, number> = {
  'Januari 2026': 0,
  'Februari 2026': 1,
  'Maret 2026': 2,
  'April 2026': 3,
  'Mei 2026': 4,
  'Juni 2026': 5,
  'Juli 2026': 6,
  'Agustus 2026': 7,
  'September 2026': 8,
  'Oktober 2026': 9,
  'November 2026': 10,
  'Desember 2026': 11,
};

export const MONTHS_2026_LIST = Object.keys(MONTH_INDEX_MAP);

export function formatNowTimestamp(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export function formatTodayDate(): string {
  return new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Check if a 2026 month is past its due date (10th of that month).
 * For demo stability, we evaluate months up to the current month (capped at Mei-Juni 2026 minimum so demo always detects overdue Kas/SPP).
 */
export function getPastDueMonths(now: Date = new Date()): string[] {
  const year = now.getFullYear();
  const month = now.getMonth(); // 0..11
  const day = now.getDate();

  return MONTHS_2026_LIST.filter((label) => {
    const idx = MONTH_INDEX_MAP[label];
    if (year > 2026) {
      // In later years, cap at Semester Genap (Jan - Jun 2026) for demo clarity if needed, or all 2026 months up to Juni 2026
      return idx <= 5;
    }
    if (year < 2026) return false;
    if (idx < month) return true;
    if (idx === month && day > 10) return true;
    return false;
  });
}

export function isMonthCovered(keuangans: Keuangan[], santriId: string, jenis: 'spp' | 'kas_santri', monthLabel: string): boolean {
  return keuangans.some((k) => {
    if (k.santriId !== santriId || k.jenis !== jenis) return false;
    if (k.status !== 'lunas' && k.status !== 'pending') return false;
    return k.bulan === monthLabel || (Array.isArray(k.cakupanBulan) && k.cakupanBulan.includes(monthLabel));
  });
}

export function computeOverdueNotificationsForSantri(
  santri: Santri,
  keuangans: Keuangan[]
): Notifikasi[] {
  const pastDueMonths = getPastDueMonths();
  const result: Notifikasi[] = [];
  const todayFormatted = formatTodayDate();

  // 1. Check SPP overdue
  const overdueSpp = pastDueMonths.filter((m) => !isMonthCovered(keuangans, santri.id, 'spp', m));
  if (overdueSpp.length > 0) {
    const totalSpp = overdueSpp.length * 250000;
    const periodeStr = overdueSpp.length === 1 ? overdueSpp[0] : `${overdueSpp[0]} - ${overdueSpp[overdueSpp.length - 1]}`;
    const sanksiSpp =
      overdueSpp.length >= 2
        ? 'Sanksi Administratif: Surat Peringatan (SP-1), pembatasan izin keluar pondok sementara, dan wajib menghadap Bendahara Pondok bersama Wali Santri.'
        : 'Sanksi Teguran: Pengingat tertulis & pembatasan pengajuan izin keluar hingga pelunasan diverifikasi.';

    result.push({
      id: `notif-overdue-spp-${santri.id}-santri`,
      santriId: santri.id,
      targetRoles: ['santri'],
      category: 'pembayaran',
      title: `Keterlambatan Pembayaran SPP (${overdueSpp.length} Bulan)`,
      message: `Tagihan SPP periode ${periodeStr} sebesar Rp ${totalSpp.toLocaleString('id-ID')} telah melewati batas waktu (tgl 10 setiap bulan). Segera lakukan pembayaran dan unggah bukti transfer.`,
      type: 'error',
      timestamp: 'Otomatis Sistem',
      eventDate: `Batas Waktu: Tgl 10 (${periodeStr})`,
      read: false,
      important: true,
      actionView: 'spp',
      actionLabel: 'Bayar SPP Sekarang',
      dedupeKey: `overdue-spp-${santri.id}-santri-${overdueSpp.join(',')}`,
      sanksiInfo: sanksiSpp,
    });

    result.push({
      id: `notif-overdue-spp-${santri.id}-ortu`,
      santriId: santri.id,
      targetRoles: ['ortu'],
      category: 'pembayaran',
      title: `Pemberitahuan Tunggakan SPP Ananda ${santri.name}`,
      message: `Ananda ${santri.name} (Kamar ${santri.kamar}) belum menyelesaikan pembayaran SPP untuk periode ${periodeStr} sejumlah Rp ${totalSpp.toLocaleString('id-ID')} dan telah melewati batas waktu.`,
      type: 'error',
      timestamp: 'Otomatis Sistem',
      eventDate: `Batas Waktu: Tgl 10 (${periodeStr})`,
      read: false,
      important: true,
      actionView: 'spp',
      actionLabel: 'Lihat Tagihan SPP',
      dedupeKey: `overdue-spp-${santri.id}-ortu-${overdueSpp.join(',')}`,
      sanksiInfo: sanksiSpp,
      suratPemberitahuan: {
        nomorSurat: `042/KEU-SPP/PPM-DT/${new Date().getFullYear()}`,
        perihal: 'Pemberitahuan Keterlambatan Pembayaran SPP & Sanksi Administratif',
        tanggalSurat: todayFormatted,
        penerima: `${santri.waliName} (Wali Santri ${santri.name})`,
        santriNama: santri.name,
        kamar: santri.kamar,
        sanksi: sanksiSpp,
        isiSurat: `Dengan hormat, kami informasikan bahwa hingga tanggal ${todayFormatted}, ananda ${santri.name} (NIS: ${santri.nis}, Kamar: ${santri.kamar}) tercatat belum melakukan pembayaran SPP untuk periode ${periodeStr} dengan total tunggakan sebesar Rp ${totalSpp.toLocaleString('id-ID')}.\n\nMohon kesediaan Bapak/Ibu Wali Santri untuk segera menindaklanjuti pelunasan melalui menu Tagihan SPP pada portal SIMKAS atau menghubungi Bendahara Pondok.`,
      },
    });
  }

  // 2. Check Kas Santri overdue
  const overdueKas = pastDueMonths.filter((m) => !isMonthCovered(keuangans, santri.id, 'kas_santri', m));
  if (overdueKas.length > 0) {
    const totalKas = overdueKas.length * 50000;
    const periodeStr = overdueKas.join(', ');
    const sanksiKas =
      overdueKas.length >= 2
        ? 'Sanksi Ketertiban Kamar: Piket kebersihan serambi asrama tambahan & teguran tertulis dari Pembina Kamar.'
        : 'Sanksi Teguran: Peringatan lisan oleh Bendahara Kamar.';

    result.push({
      id: `notif-overdue-kas-${santri.id}-santri`,
      santriId: santri.id,
      targetRoles: ['santri'],
      category: 'pembayaran',
      title: `Tunggakan Iuran Kas Santri (${overdueKas.length} Bulan)`,
      message: `Iuran Kas Santri bulan ${periodeStr} sebesar Rp ${totalKas.toLocaleString('id-ID')} belum dibayar dan melewati batas waktu tanggal 10.`,
      type: 'warning',
      timestamp: 'Otomatis Sistem',
      eventDate: `Batas Waktu: Tgl 10 (${periodeStr})`,
      read: false,
      important: true,
      actionView: 'kas-santri',
      actionLabel: 'Bayar Kas Santri',
      dedupeKey: `overdue-kas-${santri.id}-santri-${overdueKas.join(',')}`,
      sanksiInfo: sanksiKas,
    });

    result.push({
      id: `notif-overdue-kas-${santri.id}-ortu`,
      santriId: santri.id,
      targetRoles: ['ortu'],
      category: 'pembayaran',
      title: `Pemberitahuan Tunggakan Kas Santri (${santri.name})`,
      message: `Ananda ${santri.name} memiliki tunggakan Iuran Kas Kamar/Asrama untuk bulan ${periodeStr} sebesar Rp ${totalKas.toLocaleString('id-ID')} yang telah melewati jatuh tempo.`,
      type: 'warning',
      timestamp: 'Otomatis Sistem',
      eventDate: `Batas Waktu: Tgl 10 (${periodeStr})`,
      read: false,
      important: true,
      actionView: 'kas-santri',
      actionLabel: 'Lihat Iuran Kas',
      dedupeKey: `overdue-kas-${santri.id}-ortu-${overdueKas.join(',')}`,
      sanksiInfo: sanksiKas,
      suratPemberitahuan: {
        nomorSurat: `043/KEU-KAS/PPM-DT/${new Date().getFullYear()}`,
        perihal: 'Pemberitahuan Keterlambatan Iuran Kas Asrama & Pembinaan Santri',
        tanggalSurat: todayFormatted,
        penerima: `${santri.waliName} (Wali Santri ${santri.name})`,
        santriNama: santri.name,
        kamar: santri.kamar,
        sanksi: sanksiKas,
        isiSurat: `Dengan hormat, kami sampaikan bahwa ananda ${santri.name} (Kamar ${santri.kamar}) memiliki keterlambatan Iuran Kas Santri (kebersihan & fasilitas kamar) untuk bulan ${periodeStr} dengan total Rp ${totalKas.toLocaleString('id-ID')}.\n\nDiharapkan Bapak/Ibu Wali Santri dapat mengingatkan ananda agar segera melakukan pembayaran melalui portal SIMKAS.`,
      },
    });
  }

  return result;
}

export function computePelanggaranAndSanksiNotifications(
  santri: Santri,
  pelanggarans: PelanggaranRecord[]
): Notifikasi[] {
  const result: Notifikasi[] = [];
  const todayFormatted = formatTodayDate();
  const myPelanggarans = pelanggarans.filter((p) => p.santriId === santri.id);

  myPelanggarans.forEach((p) => {
    const statusLabel =
      p.statusHukuman === 'selesai'
        ? 'Selesai Dilaksanakan'
        : p.statusHukuman === 'proses'
        ? 'Sedang Dijalankan'
        : 'Belum Dikerjakan';

    // 1. Notifikasi Pelanggaran (Santri & Wali Santri)
    result.push({
      id: `notif-pel-${p.id}-santri`,
      santriId: santri.id,
      targetRoles: ['santri'],
      category: 'pelanggaran',
      title: `Catatan Pelanggaran: ${p.jenisPelanggaran}`,
      message: `Tercatat pelanggaran kategori ${p.kategori.toUpperCase()} (+${p.poin} poin) pada ${p.tanggal}.${p.catatan ? ` Keterangan: ${p.catatan}` : ''}`,
      type: 'error',
      timestamp: p.tanggal,
      eventDate: p.tanggal,
      read: false,
      important: p.statusHukuman !== 'selesai',
      actionView: 'kedisiplinan',
      actionLabel: 'Lihat Detail Pelanggaran',
      sanksiInfo: `${p.bentukHukuman} (Status: ${statusLabel})`,
      dedupeKey: `sync-pel-${p.id}-santri`,
    });

    result.push({
      id: `notif-pel-${p.id}-ortu`,
      santriId: santri.id,
      targetRoles: ['ortu'],
      category: 'pelanggaran',
      title: `Laporan Pelanggaran Ananda ${santri.name}`,
      message: `Ananda ${santri.name} tercatat melakukan pelanggaran "${p.jenisPelanggaran}" (+${p.poin} poin) pada ${p.tanggal}.${p.catatan ? ` Keterangan: ${p.catatan}` : ''}`,
      type: 'error',
      timestamp: p.tanggal,
      eventDate: p.tanggal,
      read: false,
      important: p.statusHukuman !== 'selesai',
      actionView: 'kedisiplinan',
      actionLabel: 'Lihat Detail Pelanggaran',
      sanksiInfo: `${p.bentukHukuman} (Status: ${statusLabel})`,
      dedupeKey: `sync-pel-${p.id}-ortu`,
      suratPemberitahuan: {
        nomorSurat: `058/KDP-PPM/DT/${new Date().getFullYear()}`,
        perihal: 'Pemberitahuan Resmi Pelanggaran Tata Tertib & Sanksi Pembinaan',
        tanggalSurat: todayFormatted,
        penerima: `${santri.waliName} (Wali Santri ${santri.name})`,
        santriNama: santri.name,
        kamar: santri.kamar,
        sanksi: p.bentukHukuman,
        isiSurat: `Dengan hormat, kami informasikan kepada Bapak/Ibu ${santri.waliName} bahwa ananda ${santri.name} (Kamar ${santri.kamar}) pada tanggal ${p.tanggal} tercatat melakukan pelanggaran tata tertib pondok kategori ${p.kategori.toUpperCase()} berupa "${p.jenisPelanggaran}" (+${p.poin} poin).\n\nKeterangan: ${p.catatan || '-'}\n\nMohon dukungan Bapak/Ibu Wali Santri untuk turut membimbing ananda agar menaati tata tertib pondok pesantren.`,
      },
    });

    // 2. Notifikasi Sanksi (Santri & Wali Santri)
    result.push({
      id: `notif-sanksi-${p.id}-santri`,
      santriId: santri.id,
      targetRoles: ['santri'],
      category: 'sanksi',
      title: `Sanksi Pembinaan: ${statusLabel}`,
      message: `Sanksi "${p.bentukHukuman}" diberikan atas pelanggaran "${p.jenisPelanggaran}". Status pelaksanaan saat ini: ${statusLabel}.`,
      type: p.statusHukuman === 'selesai' ? 'success' : 'warning',
      timestamp: p.tglSelesai || p.tanggal,
      eventDate: p.tglSelesai || p.tanggal,
      read: false,
      important: p.statusHukuman !== 'selesai',
      actionView: 'kedisiplinan',
      actionLabel: 'Lihat Status Sanksi',
      sanksiInfo: `${p.bentukHukuman} (${statusLabel})`,
      dedupeKey: `sync-sanksi-${p.id}-${p.statusHukuman}-santri`,
    });

    result.push({
      id: `notif-sanksi-${p.id}-ortu`,
      santriId: santri.id,
      targetRoles: ['ortu'],
      category: 'sanksi',
      title: `Info Sanksi Ananda ${santri.name}: ${statusLabel}`,
      message: `Pelaksanaan sanksi "${p.bentukHukuman}" (alasan: ${p.jenisPelanggaran}) untuk ananda ${santri.name} berstatus: ${statusLabel}.`,
      type: p.statusHukuman === 'selesai' ? 'success' : 'warning',
      timestamp: p.tglSelesai || p.tanggal,
      eventDate: p.tglSelesai || p.tanggal,
      read: false,
      important: p.statusHukuman !== 'selesai',
      actionView: 'kedisiplinan',
      actionLabel: 'Lihat Detail Sanksi',
      sanksiInfo: `${p.bentukHukuman} (${statusLabel})`,
      dedupeKey: `sync-sanksi-${p.id}-${p.statusHukuman}-ortu`,
    });
  });

  return result;
}

export function computeAdminPendingNotifications(
  perizinans: Perizinan[],
  keuangans: Keuangan[]
): Notifikasi[] {
  const result: Notifikasi[] = [];

  // 1. Perizinan menunggu persetujuan pengurus
  perizinans
    .filter((iz) => iz.status === 'pending')
    .forEach((iz) => {
      result.push({
        id: `notif-admin-izin-${iz.id}`,
        santriId: iz.santriId,
        targetRoles: ['admin'],
        category: 'perizinan',
        title: `Persetujuan Izin: ${iz.santriNama}`,
        message: `${iz.santriNama} (${iz.kamar}) mengajukan izin ${iz.jenis} pada ${iz.tglBerangkat} s/d ${iz.tglKembali}. Alasan: ${iz.alasan}`,
        type: 'warning',
        timestamp: iz.tglPengajuan,
        eventDate: iz.tglBerangkat,
        read: false,
        important: true,
        actionView: 'perizinan',
        actionLabel: 'Verifikasi Izin',
        dedupeKey: `admin-pending-izin-${iz.id}`,
      });
    });

  // 2. Pembayaran SPP & Kas Santri menunggu persetujuan pengurus
  keuangans
    .filter((ke) => ke.status === 'pending')
    .forEach((ke) => {
      const jenisLabel = ke.jenis === 'kas_santri' ? 'Iuran Kas Santri' : ke.jenis === 'spp' ? 'SPP' : 'Donasi';
      const targetView = ke.jenis === 'kas_santri' ? 'kas-santri' : 'spp';
      result.push({
        id: `notif-admin-pay-${ke.id}`,
        santriId: ke.santriId,
        targetRoles: ['admin'],
        category: 'pembayaran',
        title: `Persetujuan ${jenisLabel}: ${ke.santriNama}`,
        message: `Bukti pembayaran ${jenisLabel} (${ke.bulan}) sebesar Rp ${ke.jumlah.toLocaleString('id-ID')} dari ${ke.santriNama} menunggu verifikasi bendahara.`,
        type: 'warning',
        timestamp: ke.tglBayar,
        eventDate: ke.tglBayar,
        read: false,
        important: true,
        actionView: targetView,
        actionLabel: 'Verifikasi Pembayaran',
        dedupeKey: `admin-pending-pay-${ke.id}`,
      });
    });

  return result;
}

export function filterNotifikasisByRole(notifikasis: Notifikasi[], role: Role, currentUserId: string): Notifikasi[] {
  return notifikasis.filter((n) => {
    // Kegiatan notifications are removed per revision
    if (n.category === 'kegiatan') return false;

    if (n.targetRoles && n.targetRoles.length > 0 && !n.targetRoles.includes(role)) {
      return false;
    }
    if (role === 'admin') {
      // Pengurus ONLY sees notifications waiting for pengurus approval
      return Boolean(n.targetRoles?.includes('admin')) && (n.id.startsWith('notif-admin-') || n.category === 'perizinan' || n.category === 'pembayaran');
    }
    if (role === 'santri') {
      if (n.santriId && n.santriId !== currentUserId && n.santriId !== 's1') return false;
      return true;
    }
    if (role === 'ortu') {
      if (n.santriId && n.santriId !== 's1') return false;
      return true;
    }
    return true;
  });
}
