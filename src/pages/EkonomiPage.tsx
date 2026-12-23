import { useMemo, useRef, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { Banknote, Building2, Coins, MoveHorizontal, TrendingUp } from 'lucide-react';
import { ChartCard } from '../components/ChartCard';
import { EChartBox, type EChartBoxHandle } from '../components/EChartBox';
import { GlosariumCard } from '../components/GlosariumCard';
import { KpiCard } from '../components/KpiCard';
import { ResponsiveTable } from '../components/ResponsiveTable';
import { downloadAsCsv } from '../services/sheetsService';
import type { DinamikaDataset } from '../types/data';
import { atYear, formatDecimal, formatDelta, formatInt, formatPercent, yearRange } from '../utils/format';

interface Props {
  dataset: DinamikaDataset;
}

const TREEMAP_COLORS = [
  '#005baa',
  '#0284c7',
  '#68b92e',
  '#f39200',
  '#0a3663',
  '#0d9488',
  '#d97706',
  '#4f46e5',
  '#059669',
  '#0369a1',
  '#ca8a04',
  '#475569',
  '#15803d',
  '#7c3aed',
  '#0891b2',
  '#b45309',
  '#64748b',
];

export function EkonomiPage({ dataset }: Props) {
  const pdrbRows = dataset.ekonomi_pdrb.data;
  const lapusRows = dataset.ekonomi_lapus.data;
  const iphRows = dataset.ekonomi_iph.data;

  const pdrbYearsDesc = useMemo(
    () => Array.from(new Set(pdrbRows.map((r) => r.tahun))).sort((a, b) => b - a),
    [pdrbRows],
  );
  const iphYearsDesc = useMemo(
    () => Array.from(new Set(iphRows.map((r) => r.tahun))).sort((a, b) => b - a),
    [iphRows],
  );

  const [selectedYear, setSelectedYear] = useState<number>(pdrbYearsDesc[0] || 2025);
  const [selectedIphYear, setSelectedIphYear] = useState<string>('Semua');

  const growthRef = useRef<EChartBoxHandle | null>(null);
  const pdrbRef = useRef<EChartBoxHandle | null>(null);
  const perkapitaRef = useRef<EChartBoxHandle | null>(null);
  const treemapLapusRef = useRef<EChartBoxHandle | null>(null);
  const treemapBaliRef = useRef<EChartBoxHandle | null>(null);
  const iphRef = useRef<EChartBoxHandle | null>(null);

  const karangasemPdrb = useMemo(
    () =>
      pdrbRows
        .filter((r) => r.kabkot.toLowerCase() === 'karangasem')
        .sort((a, b) => a.tahun - b.tahun),
    [pdrbRows],
  );

  const baliPdrbMap = useMemo(() => {
    const m = new Map<number, (typeof pdrbRows)[number]>();
    for (const r of pdrbRows) {
      if (r.kabkot.toLowerCase().includes('provinsi bali')) {
        m.set(r.tahun, r);
      }
    }
    return m;
  }, [pdrbRows]);

  const activeBaliRows = useMemo(
    () =>
      pdrbRows
        .filter(
          (r) => r.tahun === selectedYear && !r.kabkot.toLowerCase().includes('provinsi bali'),
        )
        .sort((a, b) => b.kontribusi_persen - a.kontribusi_persen),
    [pdrbRows, selectedYear],
  );

  const activeLapusRows = useMemo(
    () =>
      lapusRows
        .filter((r) => r.tahun === selectedYear)
        .sort((a, b) => b.distribusi_persen - a.distribusi_persen),
    [lapusRows, selectedYear],
  );

  const filteredIphRows = useMemo(
    () =>
      selectedIphYear === 'Semua'
        ? iphRows
        : iphRows.filter((r) => String(r.tahun) === selectedIphYear),
    [iphRows, selectedIphYear],
  );

  // KPI mengikuti tahun terpilih di kanan atas.
  const [latest, prev] = atYear(karangasemPdrb, selectedYear);
  const pdrbRange = yearRange(karangasemPdrb);
  const latestBali = latest ? baliPdrbMap.get(latest.tahun) : undefined;

  const growthOption = useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: 'axis', valueFormatter: (v) => `${formatDecimal(Number(v))}%` },
      legend: { top: 0, textStyle: { fontSize: 12, color: '#475569' } },
      grid: { left: 16, right: 16, top: 38, bottom: 24, containLabel: true },
      xAxis: { type: 'category', data: karangasemPdrb.map((r) => String(r.tahun)) },
      yAxis: {
        type: 'value',
        axisLabel: { formatter: '{value}%' },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series: [
        {
          name: 'Pertumbuhan Karangasem (%)',
          type: 'line',
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 3, color: '#005baa' },
          itemStyle: { color: '#005baa' },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#94a3b8', type: 'dotted' },
            data: [{ yAxis: 0 }],
          },
          data: karangasemPdrb.map((r) => r.pertumbuhan_ekonomi),
        },
        {
          name: 'Pertumbuhan Provinsi Bali (%)',
          type: 'line',
          smooth: true,
          symbolSize: 6,
          lineStyle: { width: 2.5, type: 'dashed', color: '#f39200' },
          itemStyle: { color: '#f39200' },
          data: karangasemPdrb.map((r) => baliPdrbMap.get(r.tahun)?.pertumbuhan_ekonomi ?? null),
        },
      ],
    }),
    [karangasemPdrb, baliPdrbMap],
  );

  const pdrbOption = useMemo<EChartsOption>(
    () => ({
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (v) => `Rp ${formatDecimal(Number(v), 2)} Miliar`,
      },
      legend: { top: 0, textStyle: { fontSize: 12, color: '#475569' } },
      grid: { left: 16, right: 16, top: 38, bottom: 24, containLabel: true },
      xAxis: { type: 'category', data: karangasemPdrb.map((r) => String(r.tahun)) },
      yAxis: {
        type: 'value',
        axisLabel: { formatter: (v: number) => `${(v / 1000).toFixed(0)}T` },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series: [
        {
          name: 'PDRB ADHB (Rp Miliar)',
          type: 'bar',
          barMaxWidth: 18,
          itemStyle: { color: '#005baa', borderRadius: [4, 4, 0, 0] },
          data: karangasemPdrb.map((r) => r.pdrb_adhb_miliar),
        },
        {
          name: 'PDRB ADHK 2010 (Rp Miliar)',
          type: 'bar',
          barMaxWidth: 18,
          itemStyle: { color: '#68b92e', borderRadius: [4, 4, 0, 0] },
          data: karangasemPdrb.map((r) => r.pdrb_adhk_miliar),
        },
      ],
    }),
    [karangasemPdrb],
  );

  const perkapitaOption = useMemo<EChartsOption>(
    () => ({
      tooltip: {
        trigger: 'axis',
        valueFormatter: (v) => `Rp ${formatDecimal(Number(v) / 1000, 2)} Juta`,
      },
      legend: { top: 0, textStyle: { fontSize: 12, color: '#475569' } },
      grid: { left: 16, right: 16, top: 38, bottom: 24, containLabel: true },
      xAxis: { type: 'category', data: karangasemPdrb.map((r) => String(r.tahun)) },
      yAxis: {
        type: 'value',
        axisLabel: { formatter: (v: number) => `${(v / 1000).toFixed(0)}jt` },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series: [
        {
          name: 'PDRB Per Kapita Karangasem',
          type: 'line',
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 3, color: '#005baa' },
          itemStyle: { color: '#005baa' },
          areaStyle: { color: 'rgba(0, 91, 170, 0.12)' },
          data: karangasemPdrb.map((r) => r.pdrb_perkapita_ribu),
        },
        {
          name: 'PDRB Per Kapita Provinsi Bali',
          type: 'line',
          smooth: true,
          symbolSize: 6,
          lineStyle: { width: 2.5, type: 'dashed', color: '#f39200' },
          itemStyle: { color: '#f39200' },
          data: karangasemPdrb.map((r) => baliPdrbMap.get(r.tahun)?.pdrb_perkapita_ribu ?? null),
        },
      ],
    }),
    [karangasemPdrb, baliPdrbMap],
  );

  const treemapLapusOption = useMemo<EChartsOption>(
    () => ({
      tooltip: {
        formatter: (info: unknown) => {
          const item = info as { name: string; value: number };
          return `<b>${item.name}</b><br/>Distribusi PDRB (${selectedYear}): <b>${formatPercent(item.value)}</b>`;
        },
      },
      series: [
        {
          type: 'treemap',
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          left: 4,
          right: 4,
          top: 4,
          bottom: 4,
          label: {
            show: true,
            formatter: (params: unknown) => {
              const p = params as { name: string; value: number };
              const short = p.name.length > 26 ? `${p.name.slice(0, 24)}…` : p.name;
              return `${short}\n${formatDecimal(p.value, 2)}%`;
            },
            fontSize: 10.5,
            fontWeight: 600,
            lineHeight: 15,
          },
          itemStyle: { borderColor: '#ffffff', borderWidth: 2, gapWidth: 2 },
          data: activeLapusRows.map((r, i) => ({
            name: r.lapangan_usaha,
            value: r.distribusi_persen,
            itemStyle: { color: TREEMAP_COLORS[i % TREEMAP_COLORS.length] },
          })),
        },
      ],
    }),
    [activeLapusRows, selectedYear],
  );

  const treemapBaliOption = useMemo<EChartsOption>(
    () => ({
      tooltip: {
        formatter: (info: unknown) => {
          const item = info as {
            name: string;
            value: number;
            data?: { pdrb_adhb_miliar?: number; pertumbuhan_ekonomi?: number };
          };
          return `<b>${item.name} (${selectedYear})</b><br/>Kontribusi ke Bali: <b>${formatPercent(item.value)}</b><br/>PDRB ADHB: Rp ${formatDecimal((item.data?.pdrb_adhb_miliar || 0) / 1000, 2)} Triliun<br/>Pertumbuhan: ${formatPercent(item.data?.pertumbuhan_ekonomi || 0)}`;
        },
      },
      series: [
        {
          type: 'treemap',
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          left: 4,
          right: 4,
          top: 4,
          bottom: 4,
          label: {
            show: true,
            formatter: (params: unknown) => {
              const p = params as { name: string; value: number };
              return `${p.name}\n${formatDecimal(p.value, 2)}%`;
            },
            fontSize: 11,
            fontWeight: 700,
            lineHeight: 16,
          },
          itemStyle: { borderColor: '#ffffff', borderWidth: 2, gapWidth: 2 },
          data: activeBaliRows.map((r, i) => {
            const isKarangasem = r.kabkot.toLowerCase().includes('karangasem');
            return {
              name: r.kabkot,
              value: r.kontribusi_persen,
              pdrb_adhb_miliar: r.pdrb_adhb_miliar,
              pertumbuhan_ekonomi: r.pertumbuhan_ekonomi,
              itemStyle: {
                color: isKarangasem ? '#f39200' : TREEMAP_COLORS[i % TREEMAP_COLORS.length],
              },
            };
          }),
        },
      ],
    }),
    [activeBaliRows, selectedYear],
  );

  const iphOption = useMemo<EChartsOption>(
    () => ({
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: unknown) => {
          const list = params as Array<{ dataIndex: number }>;
          const first = list[0];
          if (!first) return '';
          const row = filteredIphRows[first.dataIndex];
          const status = row.iph >= 0 ? 'Kenaikan Harga (+)' : 'Penurunan Harga (-)';
          return `<b>${row.bulan} ${row.tahun} (${row.minggu})</b><br/>IPH: <b>${formatPercent(row.iph)}</b><br/>${status}`;
        },
      },
      grid: { left: 16, right: 16, top: 20, bottom: 70, containLabel: true },
      dataZoom: [
        {
          type: 'inside',
          start: filteredIphRows.length > 36 ? 55 : 0,
          end: 100,
        },
        {
          type: 'slider',
          height: 30,
          bottom: 10,
          start: filteredIphRows.length > 36 ? 55 : 0,
          end: 100,
          backgroundColor: '#f1f5f9',
          borderColor: '#94a3b8',
          fillerColor: 'rgba(0, 91, 170, 0.22)',
          dataBackground: {
            lineStyle: { color: '#94a3b8' },
            areaStyle: { color: '#cbd5e1' },
          },
          selectedDataBackground: {
            lineStyle: { color: '#005baa' },
            areaStyle: { color: 'rgba(0, 91, 170, 0.35)' },
          },
          handleSize: '130%',
          handleStyle: { color: '#005baa', borderColor: '#ffffff', borderWidth: 1.5 },
          moveHandleSize: 10,
          moveHandleStyle: { color: '#005baa', opacity: 0.85 },
          emphasis: {
            handleLabel: { show: true },
            handleStyle: { color: '#0a3663' },
            moveHandleStyle: { color: '#0a3663', opacity: 1 },
          },
          textStyle: { color: '#0a3663', fontSize: 11, fontWeight: 600 },
        },
      ],
      xAxis: {
        type: 'category',
        data: filteredIphRows.map((r) => r.periode),
        axisLabel: { fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        axisLabel: { formatter: '{value}%' },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series: [
        {
          name: 'IPH Mingguan (%)',
          type: 'bar',
          barMaxWidth: 18,
          data: filteredIphRows.map((r) => ({
            value: r.iph,
            itemStyle: {
              color: r.iph >= 0 ? '#ea580c' : '#16a34a',
              borderRadius: r.iph >= 0 ? [4, 4, 0, 0] : [0, 0, 4, 4],
            },
          })),
        },
      ],
    }),
    [filteredIphRows],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-bps-blue">
            Statistik Ekonomi & Harga
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Pertumbuhan Ekonomi, PDRB & IPH Mingguan
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="ekonomi-year" className="text-xs font-semibold text-slate-600">
            Tahun Data:
          </label>
          <select
            id="ekonomi-year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 focus:border-bps-blue focus:outline-none"
          >
            {pdrbYearsDesc.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {latest && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="Pertumbuhan Ekonomi"
            year={latest.tahun}
            value={formatPercent(latest.pertumbuhan_ekonomi)}
            sublabel={latestBali ? `Provinsi Bali: ${formatPercent(latestBali.pertumbuhan_ekonomi)}` : 'Karangasem'}
            delta={
              prev
                ? {
                    ...formatDelta(latest.pertumbuhan_ekonomi, prev.pertumbuhan_ekonomi, ' persen poin'),
                    positiveIsGood: true,
                  }
                : undefined
            }
            accent="blue"
            icon={<TrendingUp className="h-5 w-5" />}
          />
          <KpiCard
            label="PDRB ADHB"
            year={latest.tahun}
            value={`Rp ${formatDecimal(latest.pdrb_adhb_miliar / 1000, 2)} T`}
            sublabel={`ADHK 2010: Rp ${formatDecimal(latest.pdrb_adhk_miliar / 1000, 2)} T`}
            accent="green"
            icon={<Banknote className="h-5 w-5" />}
          />
          <KpiCard
            label="PDRB Per Kapita ADHB"
            year={latest.tahun}
            value={`Rp ${formatDecimal(latest.pdrb_perkapita_ribu / 1000, 2)} jt`}
            sublabel={`Rp ${formatInt(Math.round(latest.pdrb_perkapita_ribu))} ribu / kapita`}
            delta={
              prev
                ? {
                    ...formatDelta(
                      latest.pdrb_perkapita_ribu / 1000,
                      prev.pdrb_perkapita_ribu / 1000,
                      ' jt',
                    ),
                    positiveIsGood: true,
                  }
                : undefined
            }
            accent="orange"
            icon={<Coins className="h-5 w-5" />}
          />
          <KpiCard
            label="Kontribusi ke PDRB Bali"
            year={latest.tahun}
            value={formatPercent(latest.kontribusi_persen)}
            sublabel="Porsi terhadap total PDRB Provinsi Bali"
            accent="navy"
            icon={<Building2 className="h-5 w-5" />}
          />
        </div>
      )}

      {/* Pertumbuhan & PDRB ADHB/ADHK */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title={`Laju Pertumbuhan Ekonomi Karangasem vs Bali (${pdrbRange})`}
          subtitle="Persentase pertumbuhan PDRB ADHK 2010 tahunan (%)"
          onExportPng={() => growthRef.current?.exportPng('pertumbuhan-ekonomi-karangasem')}
          onExportCsv={() => downloadAsCsv('ekonomi_pdrb_karangasem.csv', karangasemPdrb)}
        >
          <EChartBox ref={growthRef} option={growthOption} height={330} />
        </ChartCard>

        <ChartCard
          title={`PDRB ADHB & ADHK Kabupaten Karangasem (${pdrbRange})`}
          subtitle="Nilai nominal & riil dalam satuan Miliar Rupiah"
          onExportPng={() => pdrbRef.current?.exportPng('pdrb-adhb-adhk')}
          onExportCsv={() => downloadAsCsv('pdrb_karangasem.csv', karangasemPdrb)}
        >
          <EChartBox ref={pdrbRef} option={pdrbOption} height={330} />
        </ChartCard>
      </div>

      {/* PDRB Per Kapita ADHB */}
      <ChartCard
        title={`PDRB Per Kapita Atas Dasar Harga Berlaku (${pdrbRange})`}
        subtitle="Perbandingan PDRB per kapita Kabupaten Karangasem vs Provinsi Bali (Ribu Rupiah)"
        onExportPng={() => perkapitaRef.current?.exportPng('pdrb-perkapita-karangasem')}
        onExportCsv={() => downloadAsCsv('pdrb_perkapita.csv', karangasemPdrb)}
      >
        <EChartBox ref={perkapitaRef} option={perkapitaOption} height={300} />
      </ChartCard>

      {/* Dua Treemap (Menggantikan Treemap Tableau Ekonomi) */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title={`Komposisi Ekonomi menurut 17 Sektor Usaha (${selectedYear})`}
          subtitle="Struktur pembentuk PDRB Kabupaten Karangasem menurut kategori A–U"
          onExportPng={() => treemapLapusRef.current?.exportPng(`treemap-lapus-${selectedYear}`)}
          onExportCsv={() => downloadAsCsv(`ekonomi_lapus_${selectedYear}.csv`, activeLapusRows)}
        >
          <EChartBox ref={treemapLapusRef} option={treemapLapusOption} height={350} />
        </ChartCard>

        <ChartCard
          title={`Kontribusi Ekonomi Kabupaten/Kota se-Bali (${selectedYear})`}
          onExportPng={() => treemapBaliRef.current?.exportPng(`treemap-kontribusi-bali-${selectedYear}`)}
          onExportCsv={() => downloadAsCsv(`ekonomi_bali_${selectedYear}.csv`, activeBaliRows)}
        >
          <EChartBox ref={treemapBaliRef} option={treemapBaliOption} height={350} />
        </ChartCard>
      </div>

      {/* IPH Mingguan + Tabel Lapangan Usaha */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          className="lg:col-span-7"
          title="Indeks Perkembangan Harga (IPH) Mingguan Karangasem"
          subtitle="Oranye: kenaikan harga (+) | Hijau: penurunan harga (-)"
          onExportPng={() => iphRef.current?.exportPng('iph-mingguan-karangasem')}
          onExportCsv={() => downloadAsCsv('ekonomi_iph.csv', filteredIphRows)}
          controls={
            <select
              value={selectedIphYear}
              onChange={(e) => setSelectedIphYear(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
            >
              <option value="Semua">Semua Tahun</option>
              {iphYearsDesc.map((y) => (
                <option key={y} value={String(y)}>
                  Tahun {y}
                </option>
              ))}
            </select>
          }
        >
          <EChartBox ref={iphRef} option={iphOption} height={350} />
                  <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-sky-50 px-3 py-2 text-xs font-medium text-bps-navy">
            <MoveHorizontal className="h-4 w-4 shrink-0 text-bps-blue" />
            Tarik ujung slider biru di bawah grafik (atau scroll pada grafik) untuk memilih rentang minggu.
          </p>
          <p className="mt-2 text-left text-[11px] text-slate-500">
            Sumber data IPH: Dinas Koperasi, Usaha Kecil Menengah, Perindustrian dan Perdagangan Kabupaten
            Karangasem.
          </p>
        </ChartCard>

        <ChartCard
          className="lg:col-span-5"
          title={`Tabel 17 Lapangan Usaha (${selectedYear})`}
          subtitle="Distribusi persentase pembentuk PDRB Karangasem"
          onExportCsv={() => downloadAsCsv(`rincian_lapus_${selectedYear}.csv`, activeLapusRows)}
        >
          <ResponsiveTable
            rows={activeLapusRows}
            searchableKeys={['lapangan_usaha']}
            searchPlaceholder="Cari kategori lapangan usaha..."
            maxHeight={340}
            columns={[
              { key: 'lapangan_usaha', label: 'Lapangan Usaha' },
              {
                key: 'distribusi_persen',
                label: 'Distribusi',
                align: 'right',
                render: (r) => (
                  <span className="font-semibold text-bps-blue">
                    {formatPercent(r.distribusi_persen)}
                  </span>
                ),
              },
            ]}
          />
        </ChartCard>
      </div>

      <GlosariumCard keywords={['pdrb', 'iph']} />
    </div>
  );
}
