/**
 * ============================================================
 * CONFIG.JS — PUSAT PENGATURAN PASPOR LITERASI CIL02
 * Ubah pengaturan di file ini saja tanpa perlu mengedit HTML/JS lain.
 * ============================================================
 */
window.APP_CONFIG = {
  // URL Web App Google Apps Script (akhiran /exec)
  API_URL: "https://script.google.com/macros/s/AKfycbxmfsEbqCh6UObnx5DWIlV0qm1guCtFCDzZMrR35EazDozlmIhxTDHG58CgFbmkX2JORQ/exec",

  // Identitas Sekolah & Program
  APP_TITLE: "Paspor Literasi Cil02",
  SCHOOL_NAME: "SDN Cililitan 02",
  APP_SUBTITLE: "Program Literasi 18 Kelas • Setor Kamis & Panggung Jumat",

  // Lokasi File Aset Gambar di folder assets/
  // Nanti kalau logo & ikon dari Canva sudah siap (format .webp / .png),
  // cukup ganti nama filenya di bawah ini!
  ASSETS: {
    LOGO_SEKOLAH: "assets/logo-sekolah.webp",
  ICON_JUMAT: "assets/ikon-jumat.webp",
  ICON_HARI: "assets/ikon-hari.webp",
  ICON_KAMERA: "assets/ikon-kamera.webp",
  ICON_BUKU: "assets/ikon-buku.webp",
  ICON_PANGGUNG: "assets/ikon-panggung.webp"
  },

  // Pilihan cepat alasan hari kosong (tinggal tap untuk guru senior)
  QUICK_SKIP_REASONS: [
    "Upacara Bendera",
    "Ulangan / Asesmen",
    "Hari Libur / Tanggal Merah",
    "Kegiatan Sekolah / Rapat"
  ],

  // Pilihan jenis tampil Jumat
  REP_TYPES: [
    { value: "Mendongeng", label: "Mendongeng", desc: "Bercerita ekspresif" },
    { value: "Baca Puisi", label: "Baca Puisi", desc: "Membacakan puisi" },
    { value: "Menceritakan Kembali", label: "Cerita Ulang", desc: "Ringkas isi buku" },
    { value: "Pidato / Ceramah", label: "Pidato / Kultum", desc: "Ceramah singkat" },
    { value: "Lainnya", label: "Lainnya", desc: "Tampilan kreatif" }
  ],

  // Pilihan Radar Bakat untuk Bank Bibit Lomba
  TALENT_TAGS: [
    "Suara Lantang",
    "Ekspresif",
    "Percaya Diri",
    "Rekomendasi Lomba"
  ]
};
