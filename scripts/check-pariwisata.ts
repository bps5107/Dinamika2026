// Uji cepat aturan agregasi pariwisata: `node scripts/check-pariwisata.ts` (Node ≥ 22.6).
import assert from 'node:assert/strict';
import { aggregatePeriod, bulanNum, TAMU_KEYS, TPK_KEYS, WISNUS_KEYS } from '../src/utils/pariwisata.ts';

const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const w = (tahun: number, bulan: string, t: number | null, a: number | null) => ({
  tahun, bulan, bulan_num: bulanNum(bulan), kabkot: 'Karangasem', wisnus_tujuan: t, wisnus_asal: a,
});

assert.equal(bulanNum('Januari'), 1);
assert.equal(bulanNum('agust'), 8);
assert.equal(bulanNum('Tahunan'), 13);
assert.equal(bulanNum(''), 0);
assert.equal(bulanNum('xyz'), 0);

// 2024: 12 bulan + baris resmi Tahunan; 2025: YTD Jan–Okt.
const rows = [
  ...BLN.map((b) => w(2024, b, 10, 4)),
  w(2024, 'Tahunan', 999, 400),
  ...BLN.slice(0, 10).map((b) => w(2025, b, 12, null)),
];

const tahunan24 = aggregatePeriod(rows, 2024, 'Tahunan', WISNUS_KEYS, 'sum').get('Karangasem')!;
assert.equal(tahunan24.wisnus_tujuan, 999, 'baris resmi Tahunan diutamakan');
assert.equal(tahunan24.note, '');

const ytd25 = aggregatePeriod(rows, 2025, 'Tahunan', WISNUS_KEYS, 'sum').get('Karangasem')!;
assert.equal(ytd25.wisnus_tujuan, 120);
assert.equal(ytd25.wisnus_asal, null, 'semua null tetap null, bukan 0');
assert.equal(ytd25.note, 'YTD Jan–Okt');
assert.equal(ytd25.lastMonth, 10);

const prev = aggregatePeriod(rows, 2024, 'Tahunan', WISNUS_KEYS, 'sum', ytd25.lastMonth).get('Karangasem')!;
assert.equal(prev.wisnus_tujuan, 100, 'YoY YTD dibandingkan Jan–Okt tahun lalu, bukan baris Tahunan');

const okt = aggregatePeriod(rows, 2025, 'Oktober', WISNUS_KEYS, 'sum').get('Karangasem')!;
assert.equal(okt.wisnus_tujuan, 12);
assert.equal(aggregatePeriod(rows, 2025, 'November', WISNUS_KEYS, 'sum').size, 0);

const t = (bulan: string, g: number | null) => ({
  tahun: 2025, bulan, bulan_num: bulanNum(bulan), kabkot: 'Karangasem',
  tpk_gabungan: g, tpk_bintang: null, tpk_nonbintang: null, rlmt_gabungan: null, rlmt_asing: null, rlmt_domestik: null,
});
const tpk = aggregatePeriod([t('Januari', 40), t('Februari', 60), t('Maret', null)], 2025, 'Tahunan', TPK_KEYS, 'mean').get('Karangasem')!;
assert.equal(tpk.tpk_gabungan, 50, 'rata-rata hanya dari bulan yang terisi');
assert.equal(tpk.note, 'rata-rata s.d. Februari', 'Maret tanpa nilai TPK tidak dihitung');

// Tamu baru terisi Jan–Feb walau TPK sudah s.d. Maret: catatan YTD mengikuti kolom tamu.
const m = (bulan: string, g: number, asing: number | null) => ({
  ...t(bulan, g), tamu_asing: asing, tamu_domestik: null,
});
const tamu = aggregatePeriod([m('Januari', 40, 100), m('Februari', 60, 50), m('Maret', 50, null)], 2025, 'Tahunan', TAMU_KEYS, 'sum').get('Karangasem')!;
assert.equal(tamu.tamu_asing, 150);
assert.equal(tamu.note, 'YTD Jan–Feb');
assert.equal(tamu.lastMonth, 2);

console.log('check-pariwisata: OK');
