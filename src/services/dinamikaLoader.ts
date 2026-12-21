import realDataJson from '../data/realData.json';
import type {
  DinamikaDataset,
  EkonomiIphRow,
  EkonomiLapusRow,
  EkonomiPdrbRow,
  IpmRow,
  KemiskinanRow,
  PariwisataAkomodasiRow,
  PariwisataTpkRow,
  PariwisataWismanRow,
  PariwisataWisnusRow,
  PendudukDesaRow,
  PendudukProyeksiRow,
  PendudukUmurRow,
  PertanianRow,
  SheetDatasetResult,
  TenagaKerjaRow,
} from '../types/data';
import { BULAN, bulanNum } from '../utils/pariwisata';
import { fetchSheetWithFallback, parseNumber } from './sheetsService';

const REAL_DATA = realDataJson as {
  penduduk_desa: PendudukDesaRow[];
  penduduk_proyeksi: PendudukProyeksiRow[];
  penduduk_umur: PendudukUmurRow[];
  kemiskinan: KemiskinanRow[];
  ipm: IpmRow[];
  tenaga_kerja: TenagaKerjaRow[];
  pertanian: PertanianRow[];
  ekonomi_pdrb: EkonomiPdrbRow[];
  ekonomi_lapus: EkonomiLapusRow[];
  ekonomi_iph: EkonomiIphRow[];
  pariwisata_wisnus: PariwisataWisnusRow[];
  pariwisata_tpk: PariwisataTpkRow[];
  pariwisata_akomodasi: PariwisataAkomodasiRow[];
  pariwisata_wisman: PariwisataWismanRow[];
};

function parseNullableNumber(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s || s === '-' || s.toLowerCase() === 'n/a') return null;
  return parseNumber(s, 0);
}

function normKabkot(raw: unknown): string {
  const s = String(raw || '').trim();
  if (s.toLowerCase() === 'denpasar') return 'Kota Denpasar';
  return s;
}

// Urutan kode wilayah BPS: 5101 Jembrana … 5108 Buleleng, 5171 Kota Denpasar, lalu Provinsi Bali.
const KABKOT_ORDER = ['jembrana', 'tabanan', 'badung', 'gianyar', 'klungkung', 'bangli', 'karangasem', 'buleleng', 'kota denpasar', 'provinsi bali'];

export function kodeRank(kabkot: string): number {
  const i = KABKOT_ORDER.indexOf(kabkot.trim().toLowerCase());
  return i < 0 ? KABKOT_ORDER.length : i;
}

function byKodeWilayah<T extends { kabkot: string }>(res: SheetDatasetResult<T>): SheetDatasetResult<T> {
  return { ...res, data: [...res.data].sort((a, b) => kodeRank(a.kabkot) - kodeRank(b.kabkot)) };
}

// Kolom periode tab pariwisata bulanan. Wajib tahun & bulan (Januari–Desember/Tahunan):
// sekaligus menolak isi tab lain bila gviz mengembalikan sheet pertama karena tab belum dibuat.
function periodeOf(r: Record<string, string>) {
  const tahun = parseNumber(r.tahun, 0);
  const bulan_num = bulanNum(r.bulan || '');
  if (!tahun || !bulan_num) return null;
  return { tahun, bulan: bulan_num === 13 ? 'Tahunan' : BULAN[bulan_num - 1], bulan_num };
}

const allNull = (v: Record<string, number | null>) => Object.values(v).every((x) => x === null);
const sumPair = (a: number | null, b: number | null) => (a === null && b === null ? null : (a ?? 0) + (b ?? 0));

export async function loadAllDinamikaData(forceRefresh = false): Promise<DinamikaDataset> {
  const [
    penduduk_desa,
    penduduk_proyeksi,
    penduduk_umur,
    kemiskinan,
    ipm,
    tenaga_kerja,
    pertanian,
    ekonomi_pdrb,
    ekonomi_lapus,
    ekonomi_iph,
    pariwisata_wisnus,
    pariwisata_tpk,
    pariwisata_akomodasi,
    pariwisata_wisman,
  ] = await Promise.all([
    fetchSheetWithFallback<PendudukDesaRow>(
      'penduduk_desa',
      (r) => {
        const desa = (r.desa || r.nmdesa || '').trim().toUpperCase();
        const tahun = parseNumber(r.tahun, 0);
        if (!desa || !tahun) return null;
        const l = parseNumber(r.laki_laki ?? r.l);
        const p = parseNumber(r.perempuan ?? r.p);
        return {
          iddesa: (r.iddesa || '').trim(),
          desa,
          kecamatan: (r.kecamatan || r.nmkec || '').trim(),
          tahun,
          laki_laki: l,
          perempuan: p,
          jumlah_penduduk: parseNumber(r.jumlah_penduduk ?? r.jml, l + p),
        };
      },
      REAL_DATA.penduduk_desa,
      forceRefresh,
    ),
    fetchSheetWithFallback<PendudukProyeksiRow>(
      'penduduk_proyeksi',
      (r) => {
        const tahun = parseNumber(r.tahun, 0);
        if (!tahun) return null;
        const l = parseNumber(r.laki_laki_ribu ?? r.laki_laki);
        const p = parseNumber(r.perempuan_ribu ?? r.perempuan);
        const total = parseNumber(r.total_ribu ?? r.total, Number((l + p).toFixed(2)));
        return {
          tahun,
          laki_laki_ribu: l,
          perempuan_ribu: p,
          total_ribu: total,
          rasio_jenis_kelamin: parseNumber(
            r.rasio_jenis_kelamin,
            p > 0 ? Number(((l / p) * 100).toFixed(2)) : 100,
          ),
        };
      },
      REAL_DATA.penduduk_proyeksi,
      forceRefresh,
    ),
    fetchSheetWithFallback<PendudukUmurRow>(
      'penduduk_umur',
      (r) => {
        const tahun = parseNumber(r.tahun, 0);
        const ku = (r.kelompok_umur || '').trim();
        if (!tahun || !ku) return null;
        const l = parseNumber(r.laki_laki_ribu ?? r.laki_laki);
        const p = parseNumber(r.perempuan_ribu ?? r.perempuan);
        return {
          tahun,
          kelompok_umur: ku,
          laki_laki_ribu: l,
          perempuan_ribu: p,
          total_ribu: parseNumber(r.total_ribu ?? r.total, Number((l + p).toFixed(2))),
        };
      },
      REAL_DATA.penduduk_umur,
      forceRefresh,
    ),
    fetchSheetWithFallback<KemiskinanRow>(
      'kemiskinan',
      (r) => {
        const tahun = parseNumber(r.tahun, 0);
        const kabkot = normKabkot(r.kabkot);
        if (!tahun || !kabkot) return null;
        return {
          tahun,
          kabkot,
          persen_miskin: parseNumber(r.persen_miskin ?? r['persentase-penduduk-miskin']),
          jumlah_miskin_ribu: parseNumber(r.jumlah_miskin_ribu ?? r['jumlah-penduduk-miskin']),
          garis_kemiskinan: parseNumber(r.garis_kemiskinan ?? r['garis-kemiskinan']),
          indeks_kedalaman_p1: parseNumber(r.indeks_kedalaman_p1 ?? r['indeks-kedalaman']),
          indeks_keparahan_p2: parseNumber(r.indeks_keparahan_p2 ?? r['indeks-keparahan']),
          rasio_gini: parseNullableNumber(r.rasio_gini ?? r['rasio-gini']),
        };
      },
      REAL_DATA.kemiskinan,
      forceRefresh,
    ),
    fetchSheetWithFallback<IpmRow>(
      'ipm',
      (r) => {
        const tahun = parseNumber(r.tahun, 0);
        const kabkot = normKabkot(r.kabkot);
        if (!tahun || !kabkot) return null;
        return {
          tahun,
          kabkot,
          ipm: parseNumber(r.ipm),
          uhh: parseNumber(r.uhh ?? r['uhh-lf']),
          hls: parseNumber(r.hls),
          rls: parseNumber(r.rls),
          pengeluaran_riil: parseNumber(r.pengeluaran_riil ?? r['perkapita-sesuai']),
          pertumbuhan_ipm: parseNullableNumber(r.pertumbuhan_ipm ?? r['pertumbuhan-ipm']),
        };
      },
      REAL_DATA.ipm,
      forceRefresh,
    ),
    fetchSheetWithFallback<TenagaKerjaRow>(
      'tenaga_kerja',
      (r) => {
        const tahun = parseNumber(r.tahun, 0);
        const kabkot = normKabkot(r.kabkot);
        if (!tahun || !kabkot) return null;
        const tpak = parseNullableNumber(r.tpak);
        const bak = parseNullableNumber(r.bak);
        return {
          tahun,
          kabkot,
          penduduk_usia_kerja: parseNullableNumber(r.penduduk_usia_kerja),
          angkatan_kerja: parseNullableNumber(r.angkatan_kerja),
          tpak,
          bak: bak ?? (tpak !== null ? Number((100 - tpak).toFixed(2)) : null),
          tpt: parseNullableNumber(r.tpt ?? r['persentase-pengangguran']),
          banyaknya_pengangguran: parseNullableNumber(r.banyaknya_pengangguran),
        };
      },
      REAL_DATA.tenaga_kerja,
      forceRefresh,
    ),
    fetchSheetWithFallback<PertanianRow>(
      'pertanian',
      (r) => {
        const tahun = parseNumber(r.tahun, 0);
        const kabkot = normKabkot(r.kabkot);
        if (!tahun || !kabkot) return null;
        return {
          tahun,
          kabkot,
          luas_panen_ha: parseNumber(r.luas_panen_ha ?? r['luas-panen']),
          produksi_padi_ton: parseNumber(r.produksi_padi_ton ?? r['produksi-padi']),
          produksi_beras_ton: parseNumber(r.produksi_beras_ton ?? r['produksi-beras']),
        };
      },
      REAL_DATA.pertanian,
      forceRefresh,
    ),
    fetchSheetWithFallback<EkonomiPdrbRow>(
      'ekonomi_pdrb',
      (r) => {
        const tahun = parseNumber(r.tahun, 0);
        const kabkot = normKabkot(r.kabkot);
        if (!tahun || !kabkot) return null;
        return {
          tahun,
          kabkot,
          pdrb_adhb_miliar: parseNumber(r.pdrb_adhb_miliar ?? r['pdrb-adhb']),
          pdrb_adhk_miliar: parseNumber(r.pdrb_adhk_miliar ?? r['pdrb-adhk']),
          kontribusi_persen: parseNumber(r.kontribusi_persen ?? r['kontribusi-pdrb-adhb']),
          pertumbuhan_ekonomi: parseNumber(r.pertumbuhan_ekonomi ?? r['pertumbuhan-ekonomi']),
          pdrb_perkapita_ribu: parseNumber(r.pdrb_perkapita_ribu ?? r['pend-perkapita']),
        };
      },
      REAL_DATA.ekonomi_pdrb,
      forceRefresh,
    ),
    fetchSheetWithFallback<EkonomiLapusRow>(
      'ekonomi_lapus',
      (r) => {
        const tahun = parseNumber(r.tahun, 0);
        const lu = (r.lapangan_usaha || r['lapangan-usaha'] || '').trim();
        if (!tahun || !lu || lu.toUpperCase() === 'PDRB') return null;
        return {
          tahun,
          kabkot: normKabkot(r.kabkot || 'Karangasem'),
          lapangan_usaha: lu,
          distribusi_persen: parseNumber(r.distribusi_persen ?? r['dist-lapus']),
        };
      },
      REAL_DATA.ekonomi_lapus,
      forceRefresh,
    ),
    fetchSheetWithFallback<EkonomiIphRow>(
      'ekonomi_iph',
      (r) => {
        const tahun = parseNumber(r.tahun, 0);
        const bulan = (r.bulan || '').trim();
        const minggu = (r.minggu || '').trim();
        if (!tahun || !bulan) return null;
        return {
          tahun,
          bulan,
          minggu,
          periode: (r.periode || `${bulan.slice(0, 3)} ${tahun} ${minggu}`).trim(),
          iph: parseNumber(r.iph),
        };
      },
      REAL_DATA.ekonomi_iph,
      forceRefresh,
    ),
    fetchSheetWithFallback<PariwisataWisnusRow>(
      'pariwisata_wisnus',
      (r) => {
        const p = periodeOf(r);
        const v = {
          wisnus_tujuan: parseNullableNumber(r.wisnus_tujuan),
          wisnus_asal: parseNullableNumber(r.wisnus_asal),
        };
        const kabkot = normKabkot(r.kabkot);
        return p && kabkot && !allNull(v) ? { ...p, kabkot, ...v } : null;
      },
      REAL_DATA.pariwisata_wisnus,
      forceRefresh,
    ),
    fetchSheetWithFallback<PariwisataTpkRow>(
      'pariwisata_tpk',
      (r) => {
        const p = periodeOf(r);
        const v = {
          tpk_gabungan: parseNullableNumber(r.tpk_gabungan),
          tpk_bintang: parseNullableNumber(r.tpk_bintang),
          tpk_nonbintang: parseNullableNumber(r.tpk_nonbintang),
          rlmt_gabungan: parseNullableNumber(r.rlmt_gabungan),
          rlmt_asing: parseNullableNumber(r.rlmt_asing),
          rlmt_domestik: parseNullableNumber(r.rlmt_domestik),
          tamu_asing: parseNullableNumber(r.tamu_asing),
          tamu_domestik: parseNullableNumber(r.tamu_domestik),
        };
        const kabkot = normKabkot(r.kabkot);
        return p && kabkot && !allNull(v) ? { ...p, kabkot, ...v } : null;
      },
      REAL_DATA.pariwisata_tpk,
      forceRefresh,
    ),
    fetchSheetWithFallback<PariwisataAkomodasiRow>(
      'pariwisata_akomodasi',
      (r) => {
        const tahun = parseNumber(r.tahun, 0);
        const kabkot = normKabkot(r.kabkot);
        const v = {
          usaha_bintang: parseNullableNumber(r.usaha_bintang),
          usaha_nonbintang: parseNullableNumber(r.usaha_nonbintang),
          kamar_bintang: parseNullableNumber(r.kamar_bintang),
          kamar_nonbintang: parseNullableNumber(r.kamar_nonbintang),
          tempat_tidur_bintang: parseNullableNumber(r.tempat_tidur_bintang),
          tempat_tidur_nonbintang: parseNullableNumber(r.tempat_tidur_nonbintang),
        };
        if (!tahun || !kabkot || allNull(v)) return null;
        return {
          tahun,
          kabkot,
          ...v,
          total_usaha: sumPair(v.usaha_bintang, v.usaha_nonbintang),
          total_kamar: sumPair(v.kamar_bintang, v.kamar_nonbintang),
          total_tempat_tidur: sumPair(v.tempat_tidur_bintang, v.tempat_tidur_nonbintang),
        };
      },
      REAL_DATA.pariwisata_akomodasi,
      forceRefresh,
    ),
    fetchSheetWithFallback<PariwisataWismanRow>(
      'pariwisata_wisman',
      (r) => {
        const p = periodeOf(r);
        const wisman_bali = parseNullableNumber(r.wisman_bali);
        return p && wisman_bali !== null ? { ...p, wisman_bali } : null;
      },
      REAL_DATA.pariwisata_wisman,
      forceRefresh,
    ),
  ]);

  return {
    penduduk_desa,
    penduduk_proyeksi,
    penduduk_umur,
    kemiskinan: byKodeWilayah(kemiskinan),
    ipm: byKodeWilayah(ipm),
    tenaga_kerja: byKodeWilayah(tenaga_kerja),
    pertanian: byKodeWilayah(pertanian),
    ekonomi_pdrb: byKodeWilayah(ekonomi_pdrb),
    ekonomi_lapus,
    ekonomi_iph,
    pariwisata_wisnus: byKodeWilayah(pariwisata_wisnus),
    pariwisata_tpk: byKodeWilayah(pariwisata_tpk),
    pariwisata_akomodasi: byKodeWilayah(pariwisata_akomodasi),
    pariwisata_wisman,
  };
}
