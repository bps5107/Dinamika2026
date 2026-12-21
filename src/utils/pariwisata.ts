// Helper agregasi periode untuk tab pariwisata (Wisnus bulanan & TPK/RLMT bulanan).
// Tanpa import runtime agar bisa diuji langsung: `node scripts/check-pariwisata.ts`.

export const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const WISNUS_KEYS = ['wisnus_tujuan', 'wisnus_asal'] as const;
export const TPK_KEYS = [
  'tpk_gabungan', 'tpk_bintang', 'tpk_nonbintang', 'rlmt_gabungan', 'rlmt_asing', 'rlmt_domestik',
] as const;
export const TAMU_KEYS = ['tamu_asing', 'tamu_domestik'] as const;

/** 1–12 untuk bulan (cocok 3 huruf awal: "Jan", "Agust"), 13 untuk "Tahunan", 0 bila tidak dikenali. */
export function bulanNum(bulan: string): number {
  const b = bulan.trim().toLowerCase();
  if (b === 'tahunan') return 13;
  if (b.length < 3) return 0;
  return BULAN.findIndex((m) => m.slice(0, 3).toLowerCase() === b.slice(0, 3)) + 1;
}

export interface PeriodRow {
  tahun: number;
  bulan: string;
  bulan_num: number;
  kabkot: string;
}

export type PeriodAgg<K extends string> = { [P in K]: number | null } & {
  /** Keterangan bila bukan angka resmi/penuh, mis. "YTD Jan–Okt" atau "rata-rata s.d. Oktober". */
  note: string;
  /** Bulan terakhir yang dipakai (12 untuk baris resmi "Tahunan"). */
  lastMonth: number;
};

/**
 * Nilai per kab/kota untuk satu tahun & periode.
 * - Periode bulan: baris bulan tersebut.
 * - "Tahunan": baris resmi "Tahunan" bila ada; jika belum, agregasi bulan yang tersedia
 *   (`sum` untuk Wisnus, `mean` untuk TPK/RLMT).
 * `upTo` < 12 memaksa agregasi bulan 1..upTo (abaikan baris resmi) — dipakai untuk YoY
 * yang sebanding saat tahun berjalan baru YTD.
 */
export function aggregatePeriod<K extends string>(
  rows: (PeriodRow & { [P in K]: number | null })[],
  tahun: number,
  periode: string,
  keys: readonly K[],
  mode: 'sum' | 'mean',
  upTo = 12,
): Map<string, PeriodAgg<K>> {
  const out = new Map<string, PeriodAgg<K>>();
  const inYear = rows.filter((r) => r.tahun === tahun);

  for (const kabkot of new Set(inYear.map((r) => r.kabkot))) {
    // Hanya baris yang mengisi salah satu `keys`, agar catatan YTD/rata-rata sesuai kolom yang dihitung.
    const own = inYear.filter((r) => r.kabkot === kabkot && keys.some((k) => r[k] != null));
    const put = (src: typeof own, note: string, lastMonth: number) => {
      const agg = { note, lastMonth } as PeriodAgg<K>;
      for (const k of keys) {
        const vals = src.map((r): number | null => r[k]).filter((v): v is number => v != null);
        const sum = vals.reduce((a, v) => a + v, 0);
        (agg as Record<K, number | null>)[k] = vals.length ? (mode === 'sum' ? sum : sum / vals.length) : null;
      }
      out.set(kabkot, agg);
    };

    if (periode !== 'Tahunan') {
      const row = own.find((r) => r.bulan === periode);
      if (row) put([row], '', row.bulan_num);
      continue;
    }

    const official = own.find((r) => r.bulan_num === 13);
    if (official && upTo >= 12) {
      put([official], '', 12);
      continue;
    }

    const months = own.filter((r) => r.bulan_num <= upTo).sort((a, b) => a.bulan_num - b.bulan_num);
    if (!months.length) continue;
    const first = months[0];
    const last = months[months.length - 1];
    const note =
      mode === 'sum'
        ? months.length < 12 ? `YTD ${first.bulan.slice(0, 3)}–${last.bulan.slice(0, 3)}` : ''
        : `rata-rata s.d. ${last.bulan}`;
    put(months, note, last.bulan_num);
  }
  return out;
}

/** Ambil nilai Map berdasarkan potongan nama kab/kota (tanpa peduli huruf besar), mis. "karangasem". */
export function findKabkot<V>(m: Map<string, V>, name: string): V | undefined {
  for (const [k, v] of m) if (k.toLowerCase().includes(name)) return v;
  return undefined;
}
