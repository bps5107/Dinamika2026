import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { DeltaBadge, type Delta } from '../components/KpiCard';
import { NAV_ITEMS } from '../components/Navbar';
import type { DinamikaDataset, PageId } from '../types/data';
import { formatDecimal, formatDelta, formatInt, formatPercent, formatRupiah } from '../utils/format';

interface Props {
  dataset: DinamikaDataset;
  onSelectPage: (page: PageId) => void;
}

interface Summary {
  page: Exclude<PageId, 'beranda'>;
  year?: number;
  label: string;
  value: string;
  delta?: Delta;
  stats: { label: string; value: string }[];
}

type Num = number | null | undefined;

// Baris Karangasem terbaru & tahun sebelumnya, sama seperti KPI di tiap halaman detail.
function lastTwo<T extends { tahun: number; kabkot: string }>(rows: T[]) {
  const s = rows.filter((r) => r.kabkot.toLowerCase() === 'karangasem').sort((a, b) => a.tahun - b.tahun);
  return [s.at(-1), s.at(-2)] as const;
}

const show = (v: Num, fmt: (n: number) => string) => (v == null ? '-' : fmt(v));

const delta = (cur: Num, prev: Num, unit: string, positiveIsGood: boolean, digits = 2): Delta | undefined =>
  cur != null && prev != null ? { ...formatDelta(cur, prev, unit, digits), positiveIsGood } : undefined;

export function BerandaPage({ dataset, onSelectPage }: Props) {
  const summaries = useMemo<Summary[]>(() => {
    const desa = dataset.penduduk_desa.data;
    const desaYear = Math.max(...desa.map((r) => r.tahun));
    const desaNow = desa.filter((r) => r.tahun === desaYear);
    const sumL = desaNow.reduce((a, r) => a + r.laki_laki, 0);
    const sumP = desaNow.reduce((a, r) => a + r.perempuan, 0);

    const [kem, kemPrev] = lastTwo(dataset.kemiskinan.data);
    const [ipm, ipmPrev] = lastTwo(dataset.ipm.data);
    const [tk, tkPrev] = lastTwo(dataset.tenaga_kerja.data);
    const [tani, taniPrev] = lastTwo(dataset.pertanian.data);
    const taniBali = dataset.pertanian.data.find(
      (r) => r.tahun === tani?.tahun && r.kabkot.toLowerCase().includes('provinsi bali'),
    );
    const [eko, ekoPrev] = lastTwo(dataset.ekonomi_pdrb.data);

    return [
      {
        page: 'penduduk',
        year: desaNow.length ? desaYear : undefined,
        label: 'Jumlah Penduduk',
        value: `${formatInt(sumL + sumP)} jiwa`,
        stats: [
          { label: 'Rasio Jenis Kelamin', value: sumP ? formatDecimal((sumL / sumP) * 100) : '-' },
          { label: 'Desa/Kelurahan', value: formatInt(desaNow.length) },
        ],
      },
      {
        page: 'kemiskinan',
        year: kem?.tahun,
        label: 'Persentase Penduduk Miskin',
        value: show(kem?.persen_miskin, (v) => formatPercent(v)),
        delta: delta(kem?.persen_miskin, kemPrev?.persen_miskin, ' poin', false),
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
            value: ipm ? `${formatDecimal(ipm.hls)} / ${formatDecimal(ipm.rls)} thn` : '-',
          },
        ],
      },
      {
        page: 'tenagakerja',
        year: tk?.tahun,
        label: 'Tingkat Pengangguran Terbuka',
        value: show(tk?.tpt, (v) => formatPercent(v)),
        delta: delta(tk?.tpt, tkPrev?.tpt, ' poin', false),
        stats: [
          { label: 'TPAK', value: show(tk?.tpak, (v) => formatPercent(v)) },
          { label: 'Pengangguran', value: show(tk?.banyaknya_pengangguran, (v) => `${formatInt(v)} jiwa`) },
        ],
      },
      {
        page: 'pertanian',
        year: tani?.tahun,
        label: 'Produksi Padi (GKG)',
        value: show(tani?.produksi_padi_ton, (v) => `${formatInt(v)} ton`),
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
        delta: delta(eko?.pertumbuhan_ekonomi, ekoPrev?.pertumbuhan_ekonomi, ' poin', true),
        stats: [
          { label: 'PDRB ADHB', value: show(eko?.pdrb_adhb_miliar, (v) => `Rp ${formatDecimal(v / 1000)} T`) },
          {
            label: 'PDRB per Kapita',
            value: show(eko?.pdrb_perkapita_ribu, (v) => `Rp ${formatDecimal(v / 1000)} jt`),
          },
        ],
      },
    ];
  }, [dataset]);

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-bps-navy">
          Beranda
        </span>
        <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Ringkasan Indikator Strategis Kabupaten Karangasem
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Angka terbaru dari enam komponen DINAMIKA. Pilih kartu untuk melihat peta, tren, dan tabel lengkapnya.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {summaries.map((s) => {
          const nav = NAV_ITEMS.find((n) => n.id === s.page)!;
          const Icon = nav.icon;
          return (
            <button
              key={s.page}
              type="button"
              onClick={() => onSelectPage(s.page)}
              className="group flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-xs transition-all hover:border-bps-blue/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-bps-blue cursor-pointer"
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

              <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">{s.label}</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-slate-900">
                  {s.value}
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
                    <dt className="text-[11px] text-slate-500">{st.label}</dt>
                    <dd className="mt-0.5 truncate text-sm font-bold text-slate-800">{st.value}</dd>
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
