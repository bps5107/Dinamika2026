import { useMemo, useRef, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { MapPinned, Scale, UserCheck, Users } from 'lucide-react';
import { ChartCard } from '../components/ChartCard';
import { ChoroplethMap } from '../components/ChoroplethMap';
import { EChartBox, type EChartBoxHandle } from '../components/EChartBox';
import { GlosariumCard } from '../components/GlosariumCard';
import { KpiCard } from '../components/KpiCard';
import { ResponsiveTable } from '../components/ResponsiveTable';
import { downloadAsCsv } from '../services/sheetsService';
import type { DinamikaDataset } from '../types/data';
import { formatDecimal, formatInt } from '../utils/format';

interface Props {
  dataset: DinamikaDataset;
}

export function PendudukPage({ dataset }: Props) {
  const desaRows = dataset.penduduk_desa.data;
  const proyeksiRows = dataset.penduduk_proyeksi.data;
  const umurRows = dataset.penduduk_umur.data;

  const desaYears = useMemo(
    () => Array.from(new Set(desaRows.map((r) => r.tahun))).sort((a, b) => b - a),
    [desaRows],
  );
  const kecamatanList = useMemo(
    () => ['Semua Kecamatan', ...Array.from(new Set(desaRows.map((r) => r.kecamatan))).filter(Boolean).sort()],
    [desaRows],
  );
  const umurYears = useMemo(
    () => Array.from(new Set(umurRows.map((r) => r.tahun))).sort((a, b) => a - b),
    [umurRows],
  );
  const sortedProyeksiRows = useMemo(
    () => [...proyeksiRows].sort((a, b) => a.tahun - b.tahun),
    [proyeksiRows],
  );
  const proyeksiYears = useMemo(
    () => Array.from(new Set(sortedProyeksiRows.map((r) => r.tahun))).sort((a, b) => a - b),
    [sortedProyeksiRows],
  );

  const [selectedDesaYear, setSelectedDesaYear] = useState<number>(desaYears[0] || 2025);
  const [selectedKecamatan, setSelectedKecamatan] = useState<string>('Semua Kecamatan');
  const [selectedUmurYear, setSelectedUmurYear] = useState<number>(() => {
    const thisYear = new Date().getFullYear();
    return umurYears.includes(thisYear) ? thisYear : umurYears[umurYears.length - 1] || thisYear;
  });
  const [proyeksiStartYear, setProyeksiStartYear] = useState<number>(
    () => proyeksiYears[0] || 2020,
  );
  const [proyeksiEndYear, setProyeksiEndYear] = useState<number>(
    () => proyeksiYears[proyeksiYears.length - 1] || 2035,
  );

  const minProyeksiYear = proyeksiYears[0] ?? 2020;
  const maxProyeksiYear = proyeksiYears[proyeksiYears.length - 1] ?? 2035;
  const effectiveProyeksiStart = Math.min(
    Math.max(proyeksiStartYear, minProyeksiYear),
    maxProyeksiYear,
  );
  const effectiveProyeksiEnd = Math.max(
    effectiveProyeksiStart,
    Math.min(Math.max(proyeksiEndYear, minProyeksiYear), maxProyeksiYear),
  );

  const handleProyeksiStartChange = (year: number) => {
    setProyeksiStartYear(year);
    if (year > effectiveProyeksiEnd) {
      setProyeksiEndYear(year);
    }
  };

  const handleProyeksiEndChange = (year: number) => {
    setProyeksiEndYear(year);
    if (year < effectiveProyeksiStart) {
      setProyeksiStartYear(year);
    }
  };

  const filteredProyeksiRows = useMemo(
    () =>
      sortedProyeksiRows.filter(
        (r) => r.tahun >= effectiveProyeksiStart && r.tahun <= effectiveProyeksiEnd,
      ),
    [sortedProyeksiRows, effectiveProyeksiStart, effectiveProyeksiEnd],
  );

  const proyeksiRangeLabel =
    effectiveProyeksiStart === effectiveProyeksiEnd
      ? `${effectiveProyeksiStart}`
      : `${effectiveProyeksiStart}–${effectiveProyeksiEnd}`;

  const mapRef = useRef<EChartBoxHandle | null>(null);
  const trendRef = useRef<EChartBoxHandle | null>(null);
  const genderRef = useRef<EChartBoxHandle | null>(null);
  const pyramidRef = useRef<EChartBoxHandle | null>(null);

  const activeDesaRows = useMemo(
    () => desaRows.filter((r) => r.tahun === selectedDesaYear),
    [desaRows, selectedDesaYear],
  );

  const filteredTableDesa = useMemo(
    () =>
      activeDesaRows.filter((r) =>
        selectedKecamatan === 'Semua Kecamatan' ? true : r.kecamatan === selectedKecamatan,
      ),
    [activeDesaRows, selectedKecamatan],
  );

  const totalKpi = useMemo(() => {
    const sumPop = activeDesaRows.reduce((acc, r) => acc + r.jumlah_penduduk, 0);
    const sumL = activeDesaRows.reduce((acc, r) => acc + r.laki_laki, 0);
    const sumP = activeDesaRows.reduce((acc, r) => acc + r.perempuan, 0);
    const sexRatio = sumP > 0 ? (sumL / sumP) * 100 : 100;
    const largest = [...activeDesaRows].sort((a, b) => b.jumlah_penduduk - a.jumlah_penduduk)[0];
    return { sumPop, sumL, sumP, sexRatio, largest };
  }, [activeDesaRows]);

  const mapData = useMemo(
    () =>
      activeDesaRows.map((r) => ({
        name: r.desa,
        value: r.jumlah_penduduk,
        extra: `Kecamatan: ${r.kecamatan}<br/>Laki-laki: ${formatInt(r.laki_laki)} | Perempuan: ${formatInt(r.perempuan)}`,
      })),
    [activeDesaRows],
  );

  const proyeksiLineOption = useMemo<EChartsOption>(
    () => ({
      tooltip: {
        trigger: 'axis',
        valueFormatter: (val) => `${formatDecimal(Number(val), 2)} ribu jiwa`,
      },
      grid: { left: 16, right: 20, top: 28, bottom: 28, containLabel: true },
      xAxis: {
        type: 'category',
        data: filteredProyeksiRows.map((r) => String(r.tahun)),
        axisLine: { lineStyle: { color: '#cbd5e1' } },
      },
      yAxis: {
        type: 'value',
        scale: true,
        name: 'Ribu Jiwa',
        nameTextStyle: { fontSize: 11, color: '#64748b' },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series: [
        {
          name: 'Proyeksi Total Penduduk',
          type: 'line',
          smooth: true,
          symbolSize: 7,
          data: filteredProyeksiRows.map((r) => r.total_ribu),
          lineStyle: { width: 3, color: '#005baa' },
          itemStyle: { color: '#005baa' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(0, 91, 170, 0.24)' },
                { offset: 1, color: 'rgba(0, 91, 170, 0.01)' },
              ],
            },
          },
        },
      ],
    }),
    [filteredProyeksiRows],
  );

  const genderBarOption = useMemo<EChartsOption>(
    () => ({
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (val) => `${formatDecimal(Number(val), 2)} ribu jiwa`,
      },
      legend: { top: 0, textStyle: { fontSize: 12, color: '#475569' } },
      grid: { left: 16, right: 16, top: 38, bottom: 24, containLabel: true },
      xAxis: {
        type: 'category',
        data: filteredProyeksiRows.map((r) => String(r.tahun)),
      },
      yAxis: {
        type: 'value',
        name: 'Ribu Jiwa',
        nameTextStyle: { fontSize: 11, color: '#64748b' },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series: [
        {
          name: 'Laki-Laki',
          type: 'bar',
          barMaxWidth: 16,
          itemStyle: { color: '#005baa', borderRadius: [4, 4, 0, 0] },
          data: filteredProyeksiRows.map((r) => r.laki_laki_ribu),
        },
        {
          name: 'Perempuan',
          type: 'bar',
          barMaxWidth: 16,
          itemStyle: { color: '#f39200', borderRadius: [4, 4, 0, 0] },
          data: filteredProyeksiRows.map((r) => r.perempuan_ribu),
        },
      ],
    }),
    [filteredProyeksiRows],
  );

  const filteredUmurRows = useMemo(
    () => umurRows.filter((r) => r.tahun === selectedUmurYear),
    [umurRows, selectedUmurYear],
  );

  const pyramidOption = useMemo<EChartsOption>(
    () => ({
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: unknown) => {
          const list = params as Array<{ seriesName: string; value: number; name: string }>;
          if (!list.length) return '';
          const title = `<b>Kelompok Umur ${list[0].name} (${selectedUmurYear})</b>`;
          const lines = list.map(
            (p) => `${p.seriesName}: <b>${formatDecimal(Math.abs(p.value), 2)} ribu</b>`,
          );
          return `${title}<br/>${lines.join('<br/>')}`;
        },
      },
      legend: { top: 0, textStyle: { fontSize: 12, color: '#475569' } },
      grid: { left: 14, right: 18, top: 36, bottom: 24, containLabel: true },
      xAxis: {
        type: 'value',
        axisLabel: {
          formatter: (val: number) => `${Math.abs(val)}rb`,
        },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      yAxis: {
        type: 'category',
        axisTick: { show: false },
        data: filteredUmurRows.map((r) => r.kelompok_umur),
      },
      series: [
        {
          name: 'Laki-Laki',
          type: 'bar',
          stack: 'total',
          itemStyle: { color: '#005baa', borderRadius: [4, 0, 0, 4] },
          data: filteredUmurRows.map((r) => -r.laki_laki_ribu),
        },
        {
          name: 'Perempuan',
          type: 'bar',
          stack: 'total',
          itemStyle: { color: '#f39200', borderRadius: [0, 4, 4, 0] },
          data: filteredUmurRows.map((r) => r.perempuan_ribu),
        },
      ],
    }),
    [filteredUmurRows, selectedUmurYear],
  );

  const proyeksiRangeControls = (
    <div className="flex items-center gap-1.5">
      <select
        aria-label="Tahun awal proyeksi penduduk"
        value={effectiveProyeksiStart}
        onChange={(e) => handleProyeksiStartChange(Number(e.target.value))}
        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 focus:border-bps-blue focus:outline-none"
      >
        {proyeksiYears.map((yr) => (
          <option key={yr} value={yr}>
            {yr}
          </option>
        ))}
      </select>
      <span className="text-xs font-medium text-slate-400">–</span>
      <select
        aria-label="Tahun akhir proyeksi penduduk"
        value={effectiveProyeksiEnd}
        onChange={(e) => handleProyeksiEndChange(Number(e.target.value))}
        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 focus:border-bps-blue focus:outline-none"
      >
        {proyeksiYears.map((yr) => (
          <option key={yr} value={yr}>
            {yr}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-bps-blue">
            Statistik Kependudukan
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Demografi 78 Desa & Proyeksi Penduduk Karangasem
          </h1>
          
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="penduduk-year" className="text-xs font-semibold text-slate-600">
            Tahun Data Desa:
          </label>
          <select
            id="penduduk-year"
            value={selectedDesaYear}
            onChange={(e) => setSelectedDesaYear(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 focus:border-bps-blue focus:outline-none"
          >
            {desaYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Total Penduduk"
          year={selectedDesaYear}
          value={formatInt(totalKpi.sumPop)}
          sublabel={`Agregat ${activeDesaRows.length} Desa/Kelurahan`}
          accent="blue"
          icon={<Users className="h-5 w-5" />}
        />
        <KpiCard
          label="Penduduk Laki-Laki"
          year={selectedDesaYear}
          value={formatInt(totalKpi.sumL)}
          sublabel={`${formatDecimal((totalKpi.sumL / Math.max(totalKpi.sumPop, 1)) * 100, 2)}% dari total`}
          accent="navy"
          icon={<UserCheck className="h-5 w-5" />}
        />
        <KpiCard
          label="Rasio Jenis Kelamin"
          year={selectedDesaYear}
          value={formatDecimal(totalKpi.sexRatio, 2)}
          sublabel="Laki-laki per 100 Perempuan"
          accent="orange"
          icon={<Scale className="h-5 w-5" />}
        />
        <KpiCard
          label="Desa Berpenduduk Terbanyak"
          year={selectedDesaYear}
          value={totalKpi.largest?.desa || '-'}
          sublabel={
            totalKpi.largest
              ? `${formatInt(totalKpi.largest.jumlah_penduduk)} jiwa (Kec. ${totalKpi.largest.kecamatan})`
              : 'Belum ada data'
          }
          accent="green"
          icon={<MapPinned className="h-5 w-5" />}
        />
      </div>

      {/* Peta 78 Desa + Tren Proyeksi */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          className="lg:col-span-6"
          title={`Peta Jumlah Penduduk Menurut Desa (${selectedDesaYear})`}
          subtitle="78 Desa/Kelurahan resmi BPS Kabupaten Karangasem — arahkan kursor atau zoom untuk detail desa"
          onExportPng={() => mapRef.current?.exportPng(`peta-penduduk-desa-karangasem-${selectedDesaYear}`)}
          onExportCsv={() => downloadAsCsv(`penduduk_desa_${selectedDesaYear}.csv`, activeDesaRows)}
        >
          <ChoroplethMap
            chartRef={mapRef}
            mapId="karangasem-desa"
            geoUrl="geo/karangasem-desa.geojson"
            data={mapData}
            unit="jiwa"
            valueDigits={0}
                       showLabels={false}
            height={380}
          />
          <p className="mt-2 text-left text-[11px] text-slate-500">
            Sumber: Data Konsolidasi Kementerian Dalam Negeri (Kemendagri).
          </p>
        </ChartCard>

        <ChartCard
          className="lg:col-span-6"
          title={`Proyeksi Penduduk Kabupaten Karangasem (${proyeksiRangeLabel})`}
          subtitle="Estimasi total penduduk tahunan dalam satuan ribu jiwa"
          controls={proyeksiRangeControls}
          onExportPng={() =>
            trendRef.current?.exportPng(`proyeksi-penduduk-karangasem-${proyeksiRangeLabel}`)
          }
          onExportCsv={() =>
            downloadAsCsv(`penduduk_proyeksi_${proyeksiRangeLabel}.csv`, filteredProyeksiRows)
          }
        >
          <EChartBox ref={trendRef} option={proyeksiLineOption} height={380} />
        </ChartCard>
      </div>

      {/* Tabel 78 Desa — tepat di bawah peta */}
      <ChartCard
        title={`Daftar Jumlah Penduduk 78 Desa/Kelurahan (${selectedDesaYear})`}
        subtitle="Filter berdasarkan kecamatan atau cari nama desa tertentu"
        onExportCsv={() => downloadAsCsv(`daftar_penduduk_desa_${selectedDesaYear}.csv`, filteredTableDesa)}
        controls={
          <select
            value={selectedKecamatan}
            onChange={(e) => setSelectedKecamatan(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
          >
            {kecamatanList.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        }
      >
        <ResponsiveTable
          rows={filteredTableDesa}
          searchableKeys={['desa', 'kecamatan', 'iddesa']}
          searchPlaceholder="Cari nama desa atau kecamatan..."
          maxHeight={360}
          columns={[
            { key: 'iddesa', label: 'Kode BPS' },
            { key: 'desa', label: 'Desa / Kelurahan' },
            { key: 'kecamatan', label: 'Kecamatan' },
            {
              key: 'laki_laki',
              label: 'Laki-Laki',
              align: 'right',
              render: (r) => formatInt(r.laki_laki),
            },
            {
              key: 'perempuan',
              label: 'Perempuan',
              align: 'right',
              render: (r) => formatInt(r.perempuan),
            },
            {
              key: 'jumlah_penduduk',
              label: 'Total Penduduk',
              align: 'right',
              render: (r) => (
                <span className="font-semibold text-bps-blue">
                  {formatInt(r.jumlah_penduduk)}
                </span>
              ),
            },
          ]}
        />
      </ChartCard>

      {/* Grouped Bar Jenis Kelamin */}
      <ChartCard
        title={`Proyeksi Penduduk Menurut Jenis Kelamin (${proyeksiRangeLabel})`}
        subtitle="Perbandingan jumlah penduduk Laki-Laki dan Perempuan (ribu jiwa)"
        controls={proyeksiRangeControls}
        onExportPng={() =>
          genderRef.current?.exportPng(`penduduk-jenis-kelamin-${proyeksiRangeLabel}`)
        }
        onExportCsv={() =>
          downloadAsCsv(`penduduk_proyeksi_gender_${proyeksiRangeLabel}.csv`, filteredProyeksiRows)
        }
      >
        <EChartBox ref={genderRef} option={genderBarOption} height={320} />
      </ChartCard>

      {/* Piramida + Tabel Kelompok Umur */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          className="lg:col-span-6"
          title={`Piramida Penduduk Menurut Kelompok Umur (${selectedUmurYear})`}
          subtitle="Distribusi proyeksi penduduk Laki-Laki vs Perempuan (0–4 s.d. 75+ tahun)"
          onExportPng={() => pyramidRef.current?.exportPng(`piramida-penduduk-${selectedUmurYear}`)}
          controls={
            <select
              value={selectedUmurYear}
              onChange={(e) => setSelectedUmurYear(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
            >
              {umurYears.map((yr) => (
                <option key={yr} value={yr}>
                  Tahun {yr}
                </option>
              ))}
            </select>
          }
        >
          <EChartBox ref={pyramidRef} option={pyramidOption} height={380} />
        </ChartCard>

        <ChartCard
          className="lg:col-span-6 lg:h-0 lg:min-h-full"
          title={`Tabel Kelompok Umur (${selectedUmurYear})`}
          onExportCsv={() => downloadAsCsv(`penduduk_umur_${selectedUmurYear}.csv`, filteredUmurRows)}
        >
          <ResponsiveTable
            rows={filteredUmurRows}
            searchableKeys={['kelompok_umur']}
            searchPlaceholder="Cari kelompok umur (mis. 20-24)..."
            fillHeight
            columns={[
              { key: 'kelompok_umur', label: 'Umur' },
              {
                key: 'laki_laki_ribu',
                label: 'Laki-Laki (rb)',
                align: 'right',
                render: (r) => formatDecimal(r.laki_laki_ribu, 2),
              },
              {
                key: 'perempuan_ribu',
                label: 'Perempuan (rb)',
                align: 'right',
                render: (r) => formatDecimal(r.perempuan_ribu, 2),
              },
              {
                key: 'total_ribu',
                label: 'Total (rb)',
                align: 'right',
                render: (r) => (
                  <span className="font-semibold text-bps-navy">
                    {formatDecimal(r.total_ribu, 2)}
                  </span>
                ),
              },
            ]}
          />
        </ChartCard>
      </div>

      <GlosariumCard keywords={['proyeksi penduduk', 'penduduk menurut desa']} />
    </div>
  );
}
