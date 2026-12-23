import { useMemo, useRef, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { BookOpen, GraduationCap, HeartPulse, Wallet } from 'lucide-react';
import { ChartCard } from '../components/ChartCard';
import { ChoroplethMap } from '../components/ChoroplethMap';
import { EChartBox, type EChartBoxHandle } from '../components/EChartBox';
import { GlosariumCard } from '../components/GlosariumCard';
import { KpiCard } from '../components/KpiCard';
import { ResponsiveTable } from '../components/ResponsiveTable';
import { downloadAsCsv } from '../services/sheetsService';
import type { DinamikaDataset } from '../types/data';
import { atYear, formatDecimal, formatDelta, formatInt } from '../utils/format';

// Kategori IPM standar BPS: <60 Rendah, 60–<70 Sedang, 70–<80 Tinggi, ≥80 Sangat Tinggi.
const kategoriIpm = (v: number) => (v >= 80 ? 'Sangat Tinggi' : v >= 70 ? 'Tinggi' : v >= 60 ? 'Sedang' : 'Rendah');

interface Props {
  dataset: DinamikaDataset;
}

type ComponentMetric = 'uhh' | 'hls' | 'rls' | 'pengeluaran_riil';

const METRIC_META: Record<
  ComponentMetric,
  { label: string; unit: string; color: string; digits: number }
> = {
  uhh: { label: 'Umur Harapan Hidup (UHH)', unit: 'tahun', color: '#005baa', digits: 2 },
  hls: { label: 'Harapan Lama Sekolah (HLS)', unit: 'tahun', color: '#68b92e', digits: 2 },
  rls: { label: 'Rata-Rata Lama Sekolah (RLS)', unit: 'tahun', color: '#f39200', digits: 2 },
  pengeluaran_riil: {
    label: 'Pengeluaran per Kapita Disesuaikan',
    unit: 'Rp ribu/tahun',
    color: '#0a3663',
    digits: 0,
  },
};

export function IpmPage({ dataset }: Props) {
  const allRows = dataset.ipm.data;

  const yearsDesc = useMemo(
    () => Array.from(new Set(allRows.map((r) => r.tahun))).sort((a, b) => b - a),
    [allRows],
  );

  const [selectedYear, setSelectedYear] = useState<number>(yearsDesc[0] || 2025);
  const [selectedComponent, setSelectedComponent] = useState<ComponentMetric>('uhh');

  const mapRef = useRef<EChartBoxHandle | null>(null);
  const trenRef = useRef<EChartBoxHandle | null>(null);
  const compRef = useRef<EChartBoxHandle | null>(null);

  const karangasemSeries = useMemo(
    () =>
      allRows
        .filter((r) => r.kabkot.toLowerCase() === 'karangasem')
        .sort((a, b) => a.tahun - b.tahun),
    [allRows],
  );

  const baliSeriesMap = useMemo(() => {
    const m = new Map<number, (typeof allRows)[number]>();
    for (const r of allRows) {
      if (r.kabkot.toLowerCase().includes('provinsi bali')) {
        m.set(r.tahun, r);
      }
    }
    return m;
  }, [allRows]);

  const activeKabkotRows = useMemo(
    () =>
      allRows.filter(
        (r) => r.tahun === selectedYear && !r.kabkot.toLowerCase().includes('provinsi bali'),
      ),
    [allRows, selectedYear],
  );

  const [latest, prev] = atYear(karangasemSeries, selectedYear);
  const latestBali = latest ? baliSeriesMap.get(latest.tahun) : undefined;

  const mapData = useMemo(
    () =>
      activeKabkotRows.map((r) => ({
        name: r.kabkot,
        value: r.ipm,
        extra: `Kategori nasional: <b>${kategoriIpm(r.ipm)}</b><br/>UHH: ${formatDecimal(r.uhh)} thn | HLS: ${formatDecimal(r.hls)} thn | RLS: ${formatDecimal(r.rls)} thn<br/>Pengeluaran: Rp ${formatInt(r.pengeluaran_riil)} rb`,
      })),
    [activeKabkotRows],
  );

  // Warna peta relatif antar-9 kab/kota; kategori nasional BPS dihitung dari data agar tetap benar tiap tahun.
  const mapNote = useMemo(() => {
    if (!activeKabkotRows.length) return undefined;
    const vals = activeKabkotRows.map((r) => r.ipm);
    const lo = kategoriIpm(Math.min(...vals));
    const hi = kategoriIpm(Math.max(...vals));
    const range = lo === hi ? `kategori IPM ${lo}` : `kategori IPM ${lo} hingga ${hi}`;
    return `Skala warna menunjukkan perbandingan relatif se-Bali. Secara nasional, seluruh Kab/Kota di Bali (termasuk Karangasem) berada pada ${range}.`;
  }, [activeKabkotRows]);

  const ipmLineOption = useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: 'axis' },
      legend: { top: 0, textStyle: { fontSize: 12, color: '#475569' } },
      grid: { left: 16, right: 16, top: 38, bottom: 24, containLabel: true },
      xAxis: {
        type: 'category',
        data: karangasemSeries.map((r) => String(r.tahun)),
      },
      yAxis: {
        type: 'value',
        scale: true,
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series: [
        {
          name: 'Kab. Karangasem',
          type: 'line',
          smooth: true,
          symbolSize: 8,
          lineStyle: { width: 3, color: '#005baa' },
          itemStyle: { color: '#005baa' },
          label: { show: true, position: 'bottom', fontSize: 11, color: '#0a3663' },
          data: karangasemSeries.map((r) => r.ipm),
        },
        {
          name: 'Provinsi Bali',
          type: 'line',
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 2.5, type: 'dashed', color: '#68b92e' },
          itemStyle: { color: '#68b92e' },
          label: { show: true, position: 'top', fontSize: 11, color: '#3f6212' },
          data: karangasemSeries.map((r) => baliSeriesMap.get(r.tahun)?.ipm ?? null),
        },
      ],
    }),
    [karangasemSeries, baliSeriesMap],
  );

  const componentOption = useMemo<EChartsOption>(() => {
    const meta = METRIC_META[selectedComponent];
    return {
      tooltip: {
        trigger: 'axis',
        valueFormatter: (v) => `${formatDecimal(Number(v), meta.digits)} ${meta.unit}`,
      },
      legend: { top: 0, textStyle: { fontSize: 12, color: '#475569' } },
      grid: { left: 16, right: 20, top: 38, bottom: 24, containLabel: true },
      xAxis: {
        type: 'category',
        data: karangasemSeries.map((r) => String(r.tahun)),
      },
      yAxis: {
        type: 'value',
        scale: true,
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series: [
        {
          name: `${meta.label} (Karangasem)`,
          type: selectedComponent === 'pengeluaran_riil' ? 'bar' : 'line',
          smooth: true,
          barMaxWidth: 32,
          symbolSize: 8,
          lineStyle: { width: 3, color: meta.color },
          itemStyle: { color: meta.color, borderRadius: [6, 6, 0, 0] },
          areaStyle:
            selectedComponent !== 'pengeluaran_riil' ? { color: `${meta.color}22` } : undefined,
          data: karangasemSeries.map((r) => r[selectedComponent]),
        },
        {
          name: 'Provinsi Bali',
          type: 'line',
          smooth: true,
          symbolSize: 6,
          lineStyle: { width: 2, type: 'dashed', color: '#94a3b8' },
          itemStyle: { color: '#64748b' },
          data: karangasemSeries.map((r) => baliSeriesMap.get(r.tahun)?.[selectedComponent] ?? null),
        },
      ],
    };
  }, [karangasemSeries, baliSeriesMap, selectedComponent]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
            Pembangunan Manusia
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Indeks Pembangunan Manusia (IPM) Karangasem
          </h1>
         
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="ipm-year" className="text-xs font-semibold text-slate-600">
            Tahun Data:
          </label>
          <select
            id="ipm-year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 focus:border-bps-blue focus:outline-none"
          >
            {yearsDesc.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      {latest && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="IPM Karangasem"
            year={latest.tahun}
            value={formatDecimal(latest.ipm)}
            sublabel={latestBali ? `Provinsi Bali: ${formatDecimal(latestBali.ipm)}` : 'Kategori Tinggi'}
            delta={
              prev
                ? { ...formatDelta(latest.ipm, prev.ipm, ' poin'), positiveIsGood: true }
                : undefined
            }
            accent="blue"
            icon={<GraduationCap className="h-5 w-5" />}
          />
          <KpiCard
            label="Umur Harapan Hidup (UHH)"
            year={latest.tahun}
            value={`${formatDecimal(latest.uhh)} thn`}
            sublabel="Dimensi Umur Panjang & Sehat"
            delta={prev ? { ...formatDelta(latest.uhh, prev.uhh, ' thn'), positiveIsGood: true } : undefined}
            accent="green"
            icon={<HeartPulse className="h-5 w-5" />}
          />
          <KpiCard
            label="HLS / RLS"
            year={latest.tahun}
            value={`${formatDecimal(latest.hls)} / ${formatDecimal(latest.rls)}`}
            sublabel="Tahun (Harapan / Rata-rata)"
            accent="orange"
            icon={<BookOpen className="h-5 w-5" />}
          />
          <KpiCard
            label="Pengeluaran per Kapita"
            year={latest.tahun}
            value={`Rp ${formatInt(latest.pengeluaran_riil)} rb`}
            sublabel="Disesuaikan per tahun"
            delta={
              prev
                ? {
                    ...formatDelta(latest.pengeluaran_riil, prev.pengeluaran_riil, ' rb', 0),
                    positiveIsGood: true,
                  }
                : undefined
            }
            accent="navy"
            icon={<Wallet className="h-5 w-5" />}
          />
        </div>
      )}

      {/* Peta Bali + Tren IPM */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          className="lg:col-span-6"
          title={`Peta Capaian IPM Kabupaten/Kota se-Bali (${selectedYear})`}
          subtitle={mapNote}
          onExportPng={() => mapRef.current?.exportPng(`peta-ipm-bali-${selectedYear}`)}
          onExportCsv={() => downloadAsCsv(`ipm_bali_${selectedYear}.csv`, activeKabkotRows)}
        >
          <ChoroplethMap
            chartRef={mapRef}
            mapId="bali-kabkot"
            geoUrl="geo/bali-kabkot.geojson"
            data={mapData}
            unit="poin"
            colorRange={['#dc2626', '#fb923c', '#fef3c7', '#60a5fa', '#1d4ed8']}
            height={360}
          />
        </ChartCard>

        <ChartCard
          className="lg:col-span-6"
          title="Perkembangan IPM Karangasem vs Provinsi Bali"
          subtitle="Capaian IPM metode terbaru (UHH Long Form SP2020)"
          onExportPng={() => trenRef.current?.exportPng('tren-ipm-karangasem')}
          onExportCsv={() => downloadAsCsv('ipm_karangasem.csv', karangasemSeries)}
        >
          <EChartBox ref={trenRef} option={ipmLineOption} height={360} />
        </ChartCard>
      </div>

      {/* Komponen Penyusun IPM */}
      <ChartCard
        title={`Tren Komponen Penyusun IPM: ${METRIC_META[selectedComponent].label}`}
        subtitle="Pilih dimensi penyusun IPM di kanan atas untuk membandingkan Karangasem vs Provinsi Bali"
        onExportPng={() => compRef.current?.exportPng(`komponen-ipm-${selectedComponent}`)}
        onExportCsv={() => downloadAsCsv('ipm_komponen_karangasem.csv', karangasemSeries)}
        controls={
          <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
            {(Object.keys(METRIC_META) as ComponentMetric[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setSelectedComponent(k)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  selectedComponent === k
                    ? 'bg-bps-blue text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                {k === 'pengeluaran_riil' ? 'Pengeluaran' : k.toUpperCase()}
              </button>
            ))}
          </div>
        }
      >
        <EChartBox ref={compRef} option={componentOption} height={320} />
      </ChartCard>

      {/* Tabel Perbandingan IPM se-Bali */}
      <ChartCard
        title={`Perbandingan IPM & Komponen se-Bali (${selectedYear})`}
        subtitle="Klik judul kolom untuk mengurutkan peringkat Kabupaten/Kota"
        onExportCsv={() => downloadAsCsv(`tabel_ipm_bali_${selectedYear}.csv`, activeKabkotRows)}
      >
        <ResponsiveTable
          rows={activeKabkotRows}
          searchableKeys={['kabkot']}
          searchPlaceholder="Cari Kabupaten/Kota..."
          highlightRow={(r) => r.kabkot.toLowerCase().includes('karangasem')}
          columns={[
            { key: 'kabkot', label: 'Kabupaten / Kota' },
            {
              key: 'ipm',
              label: 'IPM',
              align: 'right',
              render: (r) => <span className="font-bold text-bps-blue">{formatDecimal(r.ipm)}</span>,
            },
            { key: 'uhh', label: 'UHH (thn)', align: 'right', render: (r) => formatDecimal(r.uhh) },
            { key: 'hls', label: 'HLS (thn)', align: 'right', render: (r) => formatDecimal(r.hls) },
            { key: 'rls', label: 'RLS (thn)', align: 'right', render: (r) => formatDecimal(r.rls) },
            {
              key: 'pengeluaran_riil',
              label: 'Pengeluaran (Rp rb)',
              align: 'right',
              render: (r) => formatInt(r.pengeluaran_riil),
            },
          ]}
        />
      </ChartCard>

      <GlosariumCard
        keywords={['ipm']}
        extraItems={
          latest
            ? [
                {
                  istilah: 'UHH',
                  kepanjangan: 'Umur Harapan Hidup',
                  definisi: `UHH Kabupaten Karangasem pada tahun ${latest.tahun} sebesar ${formatDecimal(latest.uhh)} tahun. Artinya, secara rata-rata bayi yang baru lahir pada tahun ${latest.tahun} di Kabupaten Karangasem memiliki peluang untuk bertahan hidup sampai dengan ${formatDecimal(latest.uhh)} tahun.`,
                },
                {
                  istilah: 'HLS',
                  kepanjangan: 'Harapan Lama Sekolah',
                  definisi: `Angka HLS menunjukkan peluang anak usia 7 tahun ke atas untuk mengenyam pendidikan formal pada waktu tertentu. HLS Kabupaten Karangasem pada tahun ${latest.tahun} sebesar ${formatDecimal(latest.hls)} tahun. Artinya, secara rata-rata anak usia 7 tahun yang masuk jenjang pendidikan formal pada tahun ${latest.tahun} memiliki peluang untuk bersekolah selama ${formatDecimal(latest.hls)} tahun.`,
                },
                {
                  istilah: 'RLS',
                  kepanjangan: 'Rata-Rata Lama Sekolah',
                  definisi: `RLS Kabupaten Karangasem pada tahun ${latest.tahun} sebesar ${formatDecimal(latest.rls)} tahun. Artinya, secara rata-rata penduduk Kabupaten Karangasem yang berusia 25 tahun ke atas telah menempuh pendidikan selama ${formatDecimal(latest.rls)} tahun.`,
                },
                {
                  istilah: 'Pengeluaran per Kapita Disesuaikan',
                  kepanjangan: '',
                  definisi: `Pengeluaran per kapita disesuaikan Kabupaten Karangasem pada tahun ${latest.tahun} sebesar Rp ${formatInt(latest.pengeluaran_riil * 1000)}. Artinya, secara rata-rata pengeluaran penduduk Kabupaten Karangasem selama tahun tersebut adalah Rp ${formatInt(latest.pengeluaran_riil * 1000)}.`,
                },
              ]
            : []
        }
      />
    </div>
  );
}
