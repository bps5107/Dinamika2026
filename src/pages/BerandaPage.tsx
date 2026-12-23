import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { DeltaBadge, InfoTip, type Delta } from '../components/KpiCard';
import { NAV_ITEMS } from '../components/Navbar';
import type { DinamikaDataset, PageId } from '../types/data';
import { atYear, formatDecimal, formatDelta, formatGrowth, formatInt, formatPercent, formatRupiah } from '../utils/format';
import { aggregatePeriod, findKabkot, TPK_KEYS, WISNUS_KEYS } from '../utils/pariwisata';

interface Props {
  dataset: DinamikaDataset;
  onSelectPage: (page: PageId) => void;
}

interface Summary {
  page: Exclude<PageId, 'beranda'>;
  year?: number;
  label: string;
  /** Penjelasan istilah teknis (ikon i). */
  tip?: string;
  value: string;
  /** Satuan kecil di samping angka (sama seperti KpiCard). */
  unit?: string;
  delta?: Delta;
  stats: { label: string; value: string; tip?: string }[];
}

type Num = number | null | undefined;

// Baris Karangasem pada tahun terpilih (atau tahun terakhir yang tersedia sebelumnya) & baris sebelumnya.
function lastTwo<T extends { tahun: number; kabkot: string }>(rows: T[], year: number) {
  return atYear(
    rows.filter((r) => r.kabkot.toLowerCase() === 'karangasem').sort((a, b) => a.tahun - b.tahun),
    year,
  );
}

const show = (v: Num, fmt: (n: number) => string) => (v == null ? '-' : fmt(v));

const delta = (cur: Num, prev: Num, unit: string, positiveIsGood: boolean, digits = 2): Delta | undefined =>
  cur != null && prev != null ? { ...formatDelta(cur, prev, unit, digits), positiveIsGood } : undefined;

export function BerandaPage({ dataset, onSelectPage }: Props) {
  // Pilihan tahun: gabungan tahun semua indikator, mulai dari tahun awal seri terpendek (IPM 2020).
  const years = useMemo(() => {
    const series = [
      dataset.penduduk_desa.data,
      dataset.kemiskinan.data,
      dataset.ipm.data,
      dataset.tenaga_kerja.data,
      dataset.pertanian.data,
      dataset.ekonomi_pdrb.data,
    ].map((rows) => rows.map((r) => r.tahun));
    const from = Math.max(...series.slice(1).map((ys) => Math.min(...ys)));
    // Pariwisata hanya menambah pilihan tahun, tidak ikut menentukan `from` (seri MPD Wisnus baru mulai 2023/2024).
    const wisata = [...dataset.pariwisata_wisnus.data, ...dataset.pariwisata_tpk.data].map((r) => r.tahun);
    return Array.from(new Set([...series.flat(), ...wisata]))
      .filter((y) => y >= from)
      .sort((a, b) => b - a);
  }, [dataset]);
  const [year, setYear] = useState<number>(() => years[0]);

  const summaries = useMemo<Summary[]>(() => {
    const desa = dataset.penduduk_desa.data;
    const desaYear = Math.max(0, ...desa.map((r) => r.tahun).filter((y) => y <= year));
    const desaNow = desa.filter((r) => r.tahun === desaYear);
    const sumL = desaNow.reduce((a, r) => a + r.laki_laki, 0);
    const sumP = desaNow.reduce((a, r) => a + r.perempuan, 0);

    const [kem, kemPrev] = lastTwo(dataset.kemiskinan.data, year);
    const [ipm, ipmPrev] = lastTwo(dataset.ipm.data, year);
    const [tk, tkPrev] = lastTwo(dataset.tenaga_kerja.data, year);
    const [tani, taniPrev] = lastTwo(dataset.pertanian.data, year);
    const taniBali = dataset.pertanian.data.find(
      (r) => r.tahun === tani?.tahun && r.kabkot.toLowerCase().includes('provinsi bali'),
    );
    const [eko, ekoPrev] = lastTwo(dataset.ekonomi_pdrb.data, year);
    // Pariwisata: tepat tahun terpilih (Tahunan resmi, atau YTD bila tahun berjalan).
    const wis = findKabkot(
      aggregatePeriod(dataset.pariwisata_wisnus.data, year, 'Tahunan', WISNUS_KEYS, 'sum'),
      'karangasem',
    );
    const wisPrev = findKabkot(
      aggregatePeriod(dataset.pariwisata_wisnus.data, year - 1, 'Tahunan', WISNUS_KEYS, 'sum', wis?.lastMonth),
      'karangasem',
    );
    const tpk = findKabkot(aggregatePeriod(dataset.pariwisata_tpk.data, year, 'Tahunan', TPK_KEYS, 'mean'), 'karangasem');
    const wisGrowth = formatGrowth(wis?.wisnus_tujuan, wisPrev?.wisnus_tujuan);

    return [
      {
        page: 'penduduk',
        year: desaNow.length ? desaYear : undefined,
        label: 'Jumlah Penduduk',
        value: desaNow.length ? formatInt(sumL + sumP) : '-',
        unit: 'jiwa',
        stats: [
          { label: 'Rasio Jenis Kelamin', value: sumP ? formatDecimal((sumL / sumP) * 100) : '-' },
          { label: 'Desa/Kelurahan', value: desaNow.length ? formatInt(desaNow.length) : '-' },
        ],
      },
      {
        page: 'kemiskinan',
        year: kem?.tahun,
        label: 'Persentase Penduduk Miskin',
        value: show(kem?.persen_miskin, (v) => formatPercent(v)),
        delta: delta(kem?.persen_miskin, kemPrev?.persen_miskin, ' persen poin', false),
        stats: [
          { label: 'Penduduk Miskin', value: show(kem?.jumlah_miskin_ribu, (v) => `${formatDecimal(v)} rb jiwa`) },
          { label: 'Garis Kemiskinan', value: show(kem?.garis_kemiskinan, formatRupiah) },
        ],
      },
      {
        page: 'ipm',
        year: ipm?.tahun,
        label: 'Indeks Pembangunan Manusia',
        value: show(ipm?.ipm, (v) => formatDecimal(v)),
        delta: delta(ipm?.ipm, ipmPrev?.ipm, ' poin', true),
        stats: [
          { label: 'Umur Harapan Hidup', value: show(ipm?.uhh, (v) => `${formatDecimal(v)} thn`) },
          {
            label: 'HLS / RLS',
            tip: 'HLS (Harapan Lama Sekolah): lama sekolah yang diharapkan dirasakan anak usia 7 tahun. RLS (Rata-rata Lama Sekolah): rata-rata tahun sekolah penduduk usia 25 tahun ke atas.',
            value: ipm ? `${formatDecimal(ipm.hls)} / ${formatDecimal(ipm.rls)} thn` : '-',
          },
        ],
      },
      {
        page: 'tenagakerja',
        year: tk?.tahun,
        label: 'Tingkat Pengangguran Terbuka',
        value: show(tk?.tpt, (v) => formatPercent(v)),
        delta: delta(tk?.tpt, tkPrev?.tpt, ' persen poin', false),
        stats: [
          {
            label: 'TPAK',
            tip: 'Tingkat Partisipasi Angkatan Kerja: persentase angkatan kerja terhadap penduduk usia kerja.',
            value: show(tk?.tpak, (v) => formatPercent(v)),
          },
          { label: 'Pengangguran', value: show(tk?.banyaknya_pengangguran, (v) => `${formatInt(v)} jiwa`) },
        ],
      },
      {
        page: 'pertanian',
        year: tani?.tahun,
        label: 'Produksi Padi (GKG)',
        tip: 'GKG (Gabah Kering Giling): gabah yang sudah dikeringkan hingga kadar air maksimal 14%.',
        value: show(tani?.produksi_padi_ton, formatInt),
        unit: 'ton',
        delta: delta(tani?.produksi_padi_ton, taniPrev?.produksi_padi_ton, ' ton', true, 0),
        stats: [
          { label: 'Luas Panen', value: show(tani?.luas_panen_ha, (v) => `${formatInt(v)} ha`) },
          {
            label: 'Kontribusi ke Bali',
            value:
              tani && taniBali?.produksi_padi_ton
                ? formatPercent((tani.produksi_padi_ton / taniBali.produksi_padi_ton) * 100)
                : '-',
          },
        ],
      },
      {
        page: 'ekonomi',
        year: eko?.tahun,
        label: 'Pertumbuhan Ekonomi',
        value: show(eko?.pertumbuhan_ekonomi, (v) => formatPercent(v)),
        delta: delta(eko?.pertumbuhan_ekonomi, ekoPrev?.pertumbuhan_ekonomi, ' persen poin', true),
        stats: [
          {
            label: 'PDRB ADHB',
            tip: 'Produk Domestik Regional Bruto Atas Dasar Harga Berlaku: nilai seluruh barang & jasa akhir yang dihasilkan, dihitung dengan harga tahun berjalan.',
            value: show(eko?.pdrb_adhb_miliar, (v) => `Rp ${formatDecimal(v / 1000)} T`),
          },
          {
            label: 'PDRB per Kapita',
            value: show(eko?.pdrb_perkapita_ribu, (v) => `Rp ${formatDecimal(v / 1000)} jt`),
          },
        ],
      },
      {
        page: 'pariwisata',
        year: wis || tpk ? year : undefined,
        label: wis?.note ? `Perjalanan Wisnus Tujuan (${wis.note})` : 'Perjalanan Wisnus Tujuan',
        tip: 'Wisnus (Wisatawan Nusantara): perjalanan penduduk Indonesia di dalam negeri, bukan untuk bekerja/bersekolah. Satuannya perjalanan, bukan orang.',
        value: show(wis?.wisnus_tujuan, formatInt),
        unit: 'perjalanan',
        delta: wisGrowth && { ...wisGrowth, positiveIsGood: true },
        stats: [
          { label: 'Perjalanan Wisnus Asal', value: show(wis?.wisnus_asal, (v) => `${formatInt(v)} perjalanan`) },
          {
            label: tpk?.note ? `TPK Gabungan (${tpk.note})` : 'TPK Gabungan',
            tip: 'Tingkat Penghunian Kamar: persentase malam kamar terpakai terhadap malam kamar tersedia.',
            value: show(tpk?.tpk_gabungan, (v) => formatPercent(v)),
          },
        ],
      },
    ];
  }, [dataset, year]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-bps-navy">
            Beranda
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Ringkasan Indikator Strategis Kabupaten Karangasem
          </h1>
          
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="beranda-year" className="text-xs font-semibold text-slate-600">
            Tahun:
          </label>
          <select
            id="beranda-year"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 focus:border-bps-blue focus:outline-none"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 7 kartu: flex-wrap terpusat agar baris terakhir tetap simetris (2+2+2+1 / 3+3+1 / 4+3). */}
      <div className="flex flex-wrap justify-center gap-4">
        {summaries.map((s) => {
          const nav = NAV_ITEMS.find((n) => n.id === s.page)!;
          const Icon = nav.icon;
          return (
            <button
              key={s.page}
              type="button"
              onClick={() => onSelectPage(s.page)}
              className="group flex w-full flex-col sm:w-[calc((100%_-_1rem)/2)] lg:w-[calc((100%_-_2rem)/3)] xl:w-[calc((100%_-_3rem)/4)] rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-xs transition-all hover:border-bps-blue/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-bps-blue cursor-pointer"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-bps-blue/10 text-bps-blue">
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <h2 className="text-sm font-bold text-slate-900">{nav.label}</h2>
                </div>
                {s.year && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    {s.year}
                  </span>
                )}
              </div>

              <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                {s.label}
                {s.tip && (
                  <>
                    {' '}
                    <InfoTip text={s.tip} focusable={false} />
                  </>
                )}
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="whitespace-nowrap text-2xl sm:text-[26px] font-extrabold tracking-tight text-slate-900">
                  {s.value}
                  {s.unit && s.value !== '-' && (
                    <span className="ml-1.5 text-sm font-semibold tracking-normal text-slate-500">{s.unit}</span>
                  )}
                </span>
                {s.delta && (
                  <span className="text-xs">
                    <DeltaBadge delta={s.delta} />
                  </span>
                )}
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                {s.stats.map((st) => (
                  <div key={st.label} className="min-w-0">
                    <dt className="text-[11px] text-slate-500">
                      {st.label}
                      {st.tip && (
                        <>
                          {' '}
                          <InfoTip text={st.tip} focusable={false} />
                        </>
                      )}
                    </dt>
                    <dd className="mt-0.5 break-words text-sm font-bold text-slate-800">{st.value}</dd>
                  </div>
                ))}
              </dl>

              <span className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-semibold text-bps-blue">
                Lihat detail {nav.label}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
