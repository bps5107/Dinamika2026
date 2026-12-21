import type { SheetKey } from '../types/data';

export interface SheetMetadata {
  key: SheetKey;
  tabName: string;
  page: string;
  label: string;
  columns: string[];
  envVar: string;
}

export const SHEET_REGISTRY: SheetMetadata[] = [
  {
    key: 'penduduk_desa',
    tabName: 'penduduk_desa',
    page: 'Penduduk',
    label: 'Penduduk 78 Desa Karangasem',
    columns: ['iddesa', 'desa', 'kecamatan', 'tahun', 'laki_laki', 'perempuan', 'jumlah_penduduk'],
    envVar: 'VITE_SHEET_URL_PENDUDUK_DESA',
  },
  {
    key: 'penduduk_proyeksi',
    tabName: 'penduduk_proyeksi',
    page: 'Penduduk',
    label: 'Proyeksi Penduduk 2020–2035',
    columns: ['tahun', 'laki_laki_ribu', 'perempuan_ribu', 'total_ribu', 'rasio_jenis_kelamin'],
    envVar: 'VITE_SHEET_URL_PENDUDUK_PROYEKSI',
  },
  {
    key: 'penduduk_umur',
    tabName: 'penduduk_umur',
    page: 'Penduduk',
    label: 'Proyeksi Kelompok Umur (0–4 s.d. 75+)',
    columns: ['tahun', 'kelompok_umur', 'laki_laki_ribu', 'perempuan_ribu', 'total_ribu'],
    envVar: 'VITE_SHEET_URL_PENDUDUK_UMUR',
  },
  {
    key: 'kemiskinan',
    tabName: 'kemiskinan',
    page: 'Kemiskinan',
    label: 'Kemiskinan, P1, P2, GK & Rasio Gini se-Bali',
    columns: ['tahun', 'kabkot', 'persen_miskin', 'jumlah_miskin_ribu', 'garis_kemiskinan', 'indeks_kedalaman_p1', 'indeks_keparahan_p2', 'rasio_gini'],
    envVar: 'VITE_SHEET_URL_KEMISKINAN',
  },
  {
    key: 'ipm',
    tabName: 'ipm',
    page: 'IPM',
    label: 'IPM & 4 Komponen Penyusun se-Bali',
    columns: ['tahun', 'kabkot', 'ipm', 'uhh', 'hls', 'rls', 'pengeluaran_riil', 'pertumbuhan_ipm'],
    envVar: 'VITE_SHEET_URL_IPM',
  },
  {
    key: 'tenaga_kerja',
    tabName: 'tenaga_kerja',
    page: 'Tenaga Kerja',
    label: 'Usia Kerja, TPAK, BAK & TPT se-Bali',
    columns: ['tahun', 'kabkot', 'penduduk_usia_kerja', 'angkatan_kerja', 'tpak', 'bak', 'tpt', 'banyaknya_pengangguran'],
    envVar: 'VITE_SHEET_URL_TENAGA_KERJA',
  },
  {
    key: 'pertanian',
    tabName: 'pertanian',
    page: 'Pertanian',
    label: 'Luas Panen Padi, Produksi Padi & Beras se-Bali',
    columns: ['tahun', 'kabkot', 'luas_panen_ha', 'produksi_padi_ton', 'produksi_beras_ton'],
    envVar: 'VITE_SHEET_URL_PERTANIAN',
  },
  {
    key: 'ekonomi_pdrb',
    tabName: 'ekonomi_pdrb',
    page: 'Ekonomi',
    label: 'PDRB ADHB/ADHK, Pertumbuhan & Perkapita se-Bali',
    columns: ['tahun', 'kabkot', 'pdrb_adhb_miliar', 'pdrb_adhk_miliar', 'kontribusi_persen', 'pertumbuhan_ekonomi', 'pdrb_perkapita_ribu'],
    envVar: 'VITE_SHEET_URL_EKONOMI_PDRB',
  },
  {
    key: 'ekonomi_lapus',
    tabName: 'ekonomi_lapus',
    page: 'Ekonomi',
    label: 'Distribusi PDRB 17 Lapangan Usaha Karangasem',
    columns: ['tahun', 'kabkot', 'lapangan_usaha', 'distribusi_persen'],
    envVar: 'VITE_SHEET_URL_EKONOMI_LAPUS',
  },
  {
    key: 'ekonomi_iph',
    tabName: 'ekonomi_iph',
    page: 'Ekonomi',
    label: 'Indeks Perkembangan Harga (IPH) Mingguan',
    columns: ['tahun', 'bulan', 'minggu', 'periode', 'iph'],
    envVar: 'VITE_SHEET_URL_EKONOMI_IPH',
  },
  {
    key: 'pariwisata_wisnus',
    tabName: 'pariwisata_wisnus',
    page: 'Pariwisata',
    label: 'Perjalanan Wisatawan Nusantara (MPD) Tujuan & Asal se-Bali',
    columns: ['tahun', 'bulan', 'kabkot', 'wisnus_tujuan', 'wisnus_asal'],
    envVar: 'VITE_SHEET_URL_PARIWISATA_WISNUS',
  },
  {
    key: 'pariwisata_tpk',
    tabName: 'pariwisata_tpk',
    page: 'Pariwisata',
    label: 'TPK, RLMT & Jumlah Tamu Asing/Domestik Akomodasi se-Bali (Bulanan)',
    columns: ['tahun', 'bulan', 'kabkot', 'tpk_gabungan', 'tpk_bintang', 'tpk_nonbintang', 'rlmt_gabungan', 'rlmt_asing', 'rlmt_domestik', 'tamu_asing', 'tamu_domestik'],
    envVar: 'VITE_SHEET_URL_PARIWISATA_TPK',
  },
  {
    key: 'pariwisata_akomodasi',
    tabName: 'pariwisata_akomodasi',
    page: 'Pariwisata',
    label: 'Usaha, Kamar & Tempat Tidur Akomodasi se-Bali (Tahunan)',
    columns: ['tahun', 'kabkot', 'usaha_bintang', 'usaha_nonbintang', 'kamar_bintang', 'kamar_nonbintang', 'tempat_tidur_bintang', 'tempat_tidur_nonbintang'],
    envVar: 'VITE_SHEET_URL_PARIWISATA_AKOMODASI',
  },
  {
    key: 'pariwisata_wisman',
    tabName: 'pariwisata_wisman',
    page: 'Pariwisata',
    label: 'Kunjungan Wisatawan Mancanegara ke Bali (Bulanan, Tingkat Provinsi)',
    columns: ['tahun', 'bulan', 'wisman_bali'],
    envVar: 'VITE_SHEET_URL_PARIWISATA_WISMAN',
  },
];

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return trimmed;
}

export function getActiveSpreadsheetId(): string {
  const fromEnv = (import.meta.env.VITE_GOOGLE_SHEET_ID as string | undefined) || '';
  return extractSpreadsheetId(fromEnv);
}

export function resolveSheetCsvUrl(key: SheetKey): string | null {
  const meta = SHEET_REGISTRY.find((s) => s.key === key);
  if (!meta) return null;

  const envRecord = import.meta.env as Record<string, string | undefined>;
  const specificUrl = envRecord[meta.envVar]?.trim();
  if (specificUrl) {
    return specificUrl;
  }

  const sheetId = getActiveSpreadsheetId();
  if (!sheetId) return null;

  return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(meta.tabName)}`;
}
