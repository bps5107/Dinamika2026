export type PageId =
  | 'beranda'
  | 'penduduk'
  | 'kemiskinan'
  | 'ipm'
  | 'tenagakerja'
  | 'pertanian'
  | 'ekonomi'
  | 'pariwisata';

export type SheetKey =
  | 'penduduk_desa'
  | 'penduduk_proyeksi'
  | 'penduduk_umur'
  | 'kemiskinan'
  | 'ipm'
  | 'tenaga_kerja'
  | 'pertanian'
  | 'ekonomi_pdrb'
  | 'ekonomi_lapus'
  | 'ekonomi_iph'
  | 'pariwisata_wisnus'
  | 'pariwisata_tpk'
  | 'pariwisata_akomodasi'
  | 'pariwisata_wisman';

export type DataSourceMode = 'sheets' | 'fallback';

export interface SheetDatasetResult<T> {
  data: T[];
  source: DataSourceMode;
  lastUpdated: string;
  error?: string;
}

export interface GlosariumItem {
  istilah: string;
  kepanjangan: string;
  definisi: string;
}

// 1. PENDUDUK (78 Desa Karangasem + Proyeksi 2020-2035 + 16 Kelompok Umur)
export interface PendudukDesaRow {
  iddesa: string;
  desa: string;
  kecamatan: string;
  tahun: number;
  laki_laki: number;
  perempuan: number;
  jumlah_penduduk: number;
}

export interface PendudukProyeksiRow {
  tahun: number;
  laki_laki_ribu: number;
  perempuan_ribu: number;
  total_ribu: number;
  rasio_jenis_kelamin: number;
}

export interface PendudukUmurRow {
  tahun: number;
  kelompok_umur: string;
  laki_laki_ribu: number;
  perempuan_ribu: number;
  total_ribu: number;
}

// 2. KEMISKINAN (2003-2025 x 9 Kab/Kota + Provinsi Bali)
export interface KemiskinanRow {
  tahun: number;
  kabkot: string;
  persen_miskin: number;
  jumlah_miskin_ribu: number;
  garis_kemiskinan: number;
  indeks_kedalaman_p1: number;
  indeks_keparahan_p2: number;
  rasio_gini: number | null;
}

// 3. IPM (2020-2025 x 9 Kab/Kota + Provinsi Bali)
export interface IpmRow {
  tahun: number;
  kabkot: string;
  ipm: number;
  uhh: number;
  hls: number;
  rls: number;
  pengeluaran_riil: number;
  pertumbuhan_ipm: number | null;
}

// 4. TENAGA KERJA (2013-2025 x 9 Kab/Kota + Provinsi Bali)
export interface TenagaKerjaRow {
  tahun: number;
  kabkot: string;
  penduduk_usia_kerja: number | null;
  angkatan_kerja: number | null;
  tpak: number | null;
  bak: number | null;
  tpt: number | null;
  banyaknya_pengangguran: number | null;
}

// 5. PERTANIAN (Padi & Beras KSA 2018-2025 x 9 Kab/Kota + Provinsi Bali)
export interface PertanianRow {
  tahun: number;
  kabkot: string;
  luas_panen_ha: number;
  produksi_padi_ton: number;
  produksi_beras_ton: number;
}

// 6. EKONOMI (PDRB 2013-2025 + Distribusi 17 Lapangan Usaha + IPH Mingguan)
export interface EkonomiPdrbRow {
  tahun: number;
  kabkot: string;
  pdrb_adhb_miliar: number;
  pdrb_adhk_miliar: number;
  kontribusi_persen: number;
  pertumbuhan_ekonomi: number;
  pdrb_perkapita_ribu: number;
}

export interface EkonomiLapusRow {
  tahun: number;
  kabkot: string;
  lapangan_usaha: string;
  distribusi_persen: number;
}

export interface EkonomiIphRow {
  tahun: number;
  bulan: string;
  minggu: string;
  periode: string;
  iph: number;
}

// 7. PARIWISATA (Wisnus MPD bulanan, TPK & RLMT bulanan, Kapasitas Akomodasi tahunan x 9 Kab/Kota + Provinsi Bali)
export interface PariwisataWisnusRow {
  tahun: number;
  bulan: string; // Januari–Desember atau "Tahunan"
  bulan_num: number; // 1–12, 13 = Tahunan (untuk urutan kronologis)
  kabkot: string;
  wisnus_tujuan: number | null;
  wisnus_asal: number | null;
}

export interface PariwisataTpkRow {
  tahun: number;
  bulan: string;
  bulan_num: number;
  kabkot: string;
  tpk_gabungan: number | null;
  tpk_bintang: number | null;
  tpk_nonbintang: number | null;
  rlmt_gabungan: number | null;
  rlmt_asing: number | null;
  rlmt_domestik: number | null;
  tamu_asing: number | null; // jumlah tamu menginap (VHTS)
  tamu_domestik: number | null;
}

export interface PariwisataAkomodasiRow {
  tahun: number;
  kabkot: string;
  usaha_bintang: number | null;
  usaha_nonbintang: number | null;
  kamar_bintang: number | null;
  kamar_nonbintang: number | null;
  tempat_tidur_bintang: number | null;
  tempat_tidur_nonbintang: number | null;
  total_usaha: number | null;
  total_kamar: number | null;
  total_tempat_tidur: number | null;
}

// Kunjungan wisman ke Bali menurut pintu masuk — hanya tingkat provinsi (tidak ada rincian kab/kota).
export interface PariwisataWismanRow {
  tahun: number;
  bulan: string;
  bulan_num: number;
  wisman_bali: number;
}

export interface DinamikaDataset {
  penduduk_desa: SheetDatasetResult<PendudukDesaRow>;
  penduduk_proyeksi: SheetDatasetResult<PendudukProyeksiRow>;
  penduduk_umur: SheetDatasetResult<PendudukUmurRow>;
  kemiskinan: SheetDatasetResult<KemiskinanRow>;
  ipm: SheetDatasetResult<IpmRow>;
  tenaga_kerja: SheetDatasetResult<TenagaKerjaRow>;
  pertanian: SheetDatasetResult<PertanianRow>;
  ekonomi_pdrb: SheetDatasetResult<EkonomiPdrbRow>;
  ekonomi_lapus: SheetDatasetResult<EkonomiLapusRow>;
  ekonomi_iph: SheetDatasetResult<EkonomiIphRow>;
  pariwisata_wisnus: SheetDatasetResult<PariwisataWisnusRow>;
  pariwisata_tpk: SheetDatasetResult<PariwisataTpkRow>;
  pariwisata_akomodasi: SheetDatasetResult<PariwisataAkomodasiRow>;
  pariwisata_wisman: SheetDatasetResult<PariwisataWismanRow>;
}
