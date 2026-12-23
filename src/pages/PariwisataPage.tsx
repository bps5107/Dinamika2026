import { useMemo, useRef, useState } from 'react';
import type { BarSeriesOption, EChartsOption, LineSeriesOption } from 'echarts';
import {
  ArrowLeftRight,
  Hotel,
  Info,
  MoveHorizontal,
  PlaneLanding,
  PlaneTakeoff,
} from 'lucide-react';
import { ChartCard } from '../components/ChartCard';
import { ChoroplethMap } from '../components/ChoroplethMap';
import { EChartBox, type EChartBoxHandle } from '../components/EChartBox';
import { GlosariumCard } from '../components/GlosariumCard';
import { KpiCard } from '../components/KpiCard';
import { ResponsiveTable } from '../components/ResponsiveTable';
import { kodeRank } from '../services/dinamikaLoader';
import { downloadAsCsv } from '../services/sheetsService';
import type { DinamikaDataset, PariwisataTpkRow } from '../types/data';
import { formatDecimal, formatDelta, formatGrowth, formatInt, formatPercent } from '../utils/format';
import { aggregatePeriod, BULAN, findKabkot, TPK_KEYS, WISNUS_KEYS } from '../utils/pariwisata';

interface Props {
  dataset: DinamikaDataset;
}

type Num = number | null | undefined;
type Metric =
  | 'wisnus_tujuan'
  | 'wisnus_asal'
  | 'net_wisnus'
  | 'tpk_gabungan'
  | 'total_kamar';
type Kapasitas = 'kamar' | 'usaha' | 'tempat_tidur';

interface KabkotRow {
  kabkot: string;
  wisnus_tujuan: number | null;
  wisnus_asal: number | null;
  net_wisnus: number | null;
  tpk_gabungan: number | null;
  total_usaha: number | null;
  total_kamar: number | null;
  total_tempat_tidur: number | null;
}

interface TpkPoint {
  key: number;
  label: string;
  krg?: PariwisataTpkRow;
  bali?: PariwisataTpkRow;
}

const BLUES = ['#e0f2fe', '#7dd3fc', '#0284c7', '#005baa', '#0a3663'];
const GREENS = ['#ecfccb', '#bef264', '#84cc16', '#4d7c0f', '#365314'];
const AMBERS = ['#fef3c7', '#fde68a', '#f59e0b', '#d97706', '#92400e'];
// Divergen: oranye-merah = net negatif (lebih banyak keluar), netral ≈ 0, biru = net positif (lebih banyak masuk).
const DIVERGE = ['#c2410c', '#fdba74', '#f8fafc', '#7dd3fc', '#005baa'];
const WISNUS_TIP =
  'Wisatawan Nusantara: perjalanan penduduk Indonesia di dalam negeri, bukan untuk bekerja/bersekolah, diestimasi BPS dari data posisi seluler (MPD). Satuannya perjalanan, bukan orang.';
const TPK_TIP = 'Tingkat Penghunian Kamar: persentase malam kamar yang terpakai terhadap malam kamar yang tersedia.';


const METRICS: Record<Metric, { label: string; short: string; unit: string; digits: number; colors: string[]; bar: string }> = {
  wisnus_tujuan: { label: 'Perjalanan Wisnus menurut Tujuan', short: 'Wisnus Tujuan', unit: 'perjalanan', digits: 0, colors: BLUES, bar: '#005baa' },
  wisnus_asal: { label: 'Perjalanan Wisnus menurut Asal', short: 'Wisnus Asal', unit: 'perjalanan', digits: 0, colors: GREENS, bar: '#68b92e' },
  net_wisnus: { label: 'Net Wisnus (Tujuan − Asal)', short: 'Net Wisnus', unit: 'perjalanan', digits: 0, colors: DIVERGE, bar: '#0a3663' },
  tpk_gabungan: { label: 'TPK Gabungan (%)', short: 'TPK Gabungan', unit: '%', digits: 2, colors: AMBERS, bar: '#005baa' },
  total_kamar: { label: 'Total Kamar Akomodasi', short: 'Total Kamar', unit: 'kamar', digits: 0, colors: BLUES, bar: '#0a3663' },
};

const KAPASITAS: Record<Kapasitas, string> = { kamar: 'Kamar', usaha: 'Usaha', tempat_tidur: 'Tempat Tidur' };

const AXIS_NAME = { fontSize: 11, color: '#64748b' };
const SPLIT = { lineStyle: { color: '#f1f5f9' } };
const LEGEND = { top: 0, textStyle: { fontSize: 11, color: '#475569' } };

const isKrg = (k: string) => k.toLowerCase() === 'karangasem';
const isBali = (k: string) => k.toLowerCase().includes('provinsi bali');
const show = (v: Num, f: (n: number) => string) => (v == null ? '-' : f(v));
const pct = (v: number) => formatPercent(v);
const signed = (v: number, f: (n: number) => string) => `${v > 0 ? '+' : ''}${f(v)}`;
const net = (t: Num, a: Num) => (t != null && a != null ? t - a : null);
const compact = (v: number) =>
  Math.abs(v) >= 1e6
    ? `${formatDecimal(v / 1e6, 2)} jt`
    : Math.abs(v) >= 1e4
      ? `${formatDecimal(v / 1e3, 1)} rb`
      : formatInt(v);
const growth = (cur: Num, prev: Num) => {
  const g = formatGrowth(cur, prev);
  return g && { ...g, positiveIsGood: true };
};
const periodLabel = (tahun: number, bulanNum: number) => `${BULAN[bulanNum - 1].slice(0, 3)} ${tahun}`;

// Tahun yang punya data bulanan Karangasem (untuk filter grafik tren bulanan).
const monthYears = (rows: { tahun: number; bulan_num: number; kabkot: string }[]) =>
  Array.from(new Set(rows.filter((r) => r.bulan_num <= 12 && isKrg(r.kabkot)).map((r) => r.tahun))).sort(
    (a, b) => b - a,
  );

const emptyText = (empty: boolean): EChartsOption['graphic'] =>
  empty
    ? {
        type: 'text',
        left: 'center',
        top: 'middle',
        style: { text: 'Belum ada data untuk ditampilkan', fill: '#94a3b8', fontSize: 13, fontWeight: 600 },
      }
    : [];

// Gaya slider mengikuti grafik IPH di EkonomiPage; tampilan awal ±24 bulan terakhir.
function monthZoom(n: number): EChartsOption['dataZoom'] {
  const start = n > 24 ? Math.round((1 - 24 / n) * 100) : 0;
  return [
    { type: 'inside', start, end: 100 },
    {
      type: 'slider',
      height: 30,
      bottom: 10,
      start,
      end: 100,
      backgroundColor: '#f1f5f9',
      borderColor: '#94a3b8',
      fillerColor: 'rgba(0, 91, 170, 0.22)',
      dataBackground: { lineStyle: { color: '#94a3b8' }, areaStyle: { color: '#cbd5e1' } },
      selectedDataBackground: { lineStyle: { color: '#005baa' }, areaStyle: { color: 'rgba(0, 91, 170, 0.35)' } },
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
  ];
}

function line(name: string, color: string, data: Num[], dashed = false): LineSeriesOption {
  return {
    name,
    type: 'line',
    smooth: true,
    symbolSize: 6,
    lineStyle: { width: dashed ? 2.5 : 3, color, type: dashed ? 'dashed' : 'solid' },
    itemStyle: { color },
    data: data.map((v) => v ?? null),
  };
}

// Deret bulanan TPK Karangasem & Provinsi Bali, urut kronologis.
function tpkMonthly(rows: PariwisataTpkRow[], year: string): TpkPoint[] {
  const byKey = new Map<number, TpkPoint>();
  for (const r of rows) {
    if (r.bulan_num > 12 || (year !== 'Semua' && r.tahun !== Number(year))) continue;
    const side = isKrg(r.kabkot) ? 'krg' : isBali(r.kabkot) ? 'bali' : null;
    if (!side) continue;
    const key = r.tahun * 100 + r.bulan_num;
    const point = byKey.get(key) ?? { key, label: periodLabel(r.tahun, r.bulan_num) };
    point[side] = r;
    byKey.set(key, point);
  }
  return [...byKey.values()].sort((a, b) => a.key - b.key);
}

function YearSelect({ value, onChange, years }: { value: string; onChange: (v: string) => void; years: number[] }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Filter tahun"
      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
    >
      <option value="Semua">Semua Tahun</option>
      {years.map((y) => (
        <option key={y} value={String(y)}>
          Tahun {y}
        </option>
      ))}
    </select>
  );
}

export function PariwisataPage({ dataset }: Props) {
  const wisnus = dataset.pariwisata_wisnus.data;
  const tpk = dataset.pariwisata_tpk.data;
  const akom = dataset.pariwisata_akomodasi.data;
  const hasData = wisnus.length + tpk.length + akom.length > 0;

  const yearsDesc = useMemo(
    () =>
      Array.from(new Set([...wisnus, ...tpk, ...akom].map((r) => r.tahun))).sort((a, b) => b - a),
    [wisnus, tpk, akom],
  );
  const [yearSel, setYearSel] = useState<number>(() => yearsDesc[0] ?? 0);
  const selectedYear = yearsDesc.includes(yearSel) ? yearSel : (yearsDesc[0] ?? 0);

  const [periodeSel, setPeriodeSel] = useState('Tahunan');
  const [metric, setMetric] = useState<Metric>('wisnus_tujuan');
  const [wisnusYear, setWisnusYear] = useState('Semua');
  const [tpkYear, setTpkYear] = useState('Semua');
  const [kapasitas, setKapasitas] = useState<Kapasitas>('kamar');

  const mapRef = useRef<EChartBoxHandle | null>(null);
  const rankRef = useRef<EChartBoxHandle | null>(null);
  const wisnusRef = useRef<EChartBoxHandle | null>(null);
  const tpkRef = useRef<EChartBoxHandle | null>(null);
  const akomTrenRef = useRef<EChartBoxHandle | null>(null);
  const akomBaliRef = useRef<EChartBoxHandle | null>(null);

  const monthsInYear = useMemo(() => {
    const nums = new Set(
      [...wisnus, ...tpk]
        .filter((r) => r.tahun === selectedYear && r.bulan_num <= 12)
        .map((r) => r.bulan_num),
    );
    return BULAN.filter((_, i) => nums.has(i + 1));
  }, [wisnus, tpk, selectedYear]);
  const periode = monthsInYear.includes(periodeSel) ? periodeSel : 'Tahunan';

  // Tahun/periode terpilih + tahun sebelumnya. Bila tahun berjalan baru YTD, pembanding YoY
  // memakai bulan yang sama pada tahun lalu (lastMonth), bukan angka Tahunan penuh.
  const agg = useMemo(() => {
    const w = aggregatePeriod(wisnus, selectedYear, periode, WISNUS_KEYS, 'sum');
    const t = aggregatePeriod(tpk, selectedYear, periode, TPK_KEYS, 'mean');
    const wKrg = findKabkot(w, 'karangasem');
    const tKrg = findKabkot(t, 'karangasem');
    return {
      w,
      t,
      wKrg,
      tKrg,
      wBali: findKabkot(w, 'provinsi bali'),
      tBali: findKabkot(t, 'provinsi bali'),
      wPrev: findKabkot(
        aggregatePeriod(wisnus, selectedYear - 1, periode, WISNUS_KEYS, 'sum', wKrg?.lastMonth),
        'karangasem',
      ),
      tPrev: findKabkot(
        aggregatePeriod(tpk, selectedYear - 1, periode, TPK_KEYS, 'mean', tKrg?.lastMonth),
        'karangasem',
      ),
    };
  }, [wisnus, tpk, selectedYear, periode]);
  const { wKrg, tKrg, wBali, tBali, wPrev, tPrev } = agg;

  // Akomodasi (VHTL tahunan): tahun terakhir yang tersedia ≤ tahun terpilih.
  const akomYear = useMemo(
    () => Math.max(0, ...akom.map((r) => r.tahun).filter((y) => y <= selectedYear)),
    [akom, selectedYear],
  );
  const akomNow = useMemo(() => akom.filter((r) => r.tahun === akomYear), [akom, akomYear]);

  const tableRows = useMemo<KabkotRow[]>(() => {
    const names = new Set([...agg.w.keys(), ...agg.t.keys(), ...akomNow.map((r) => r.kabkot)]);
    return [...names]
      .sort((a, b) => kodeRank(a) - kodeRank(b))
      .map((kabkot) => {
        const w = agg.w.get(kabkot);
        const t = agg.t.get(kabkot);
        const a = akomNow.find((r) => r.kabkot === kabkot);
        return {
          kabkot,
          wisnus_tujuan: w?.wisnus_tujuan ?? null,
          wisnus_asal: w?.wisnus_asal ?? null,
          net_wisnus: net(w?.wisnus_tujuan, w?.wisnus_asal),
          tpk_gabungan: t?.tpk_gabungan ?? null,
          total_usaha: a?.total_usaha ?? null,
          total_kamar: a?.total_kamar ?? null,
          total_tempat_tidur: a?.total_tempat_tidur ?? null,
        };
      });
  }, [agg, akomNow]);
  const kabkotRows = useMemo(() => tableRows.filter((r) => !isBali(r.kabkot)), [tableRows]);


  const periodeText = selectedYear ? `${periode} ${selectedYear}` : 'belum ada data';
  const periodeShort = periode === 'Tahunan' ? String(selectedYear) : periodeText;
  const netKrg = net(wKrg?.wisnus_tujuan, wKrg?.wisnus_asal);
  const ratio =
    wKrg?.wisnus_tujuan != null && wKrg.wisnus_asal ? wKrg.wisnus_tujuan / wKrg.wisnus_asal : null;


  // ---------- Peta & Peringkat ----------
  const info = METRICS[metric];

  const mapData = useMemo(
    () =>
      kabkotRows
        .filter((r) => r[metric] != null)
        .map((r) => ({
          name: r.kabkot,
          value: r[metric] as number,
          extra: `Wisnus Tujuan: ${show(r.wisnus_tujuan, formatInt)}<br/>Wisnus Asal: ${show(r.wisnus_asal, formatInt)}<br/>TPK Gabungan: ${show(r.tpk_gabungan, pct)}<br/>Total Kamar: ${show(r.total_kamar, formatInt)}`,
        })),
    [kabkotRows, metric],
  );

  const rankOption = useMemo<EChartsOption>(() => {
    const m = METRICS[metric];
    const fmt = (v: number) => formatDecimal(v, m.digits);
    const sorted = kabkotRows
      .filter((r) => r[metric] != null)
      .sort((a, b) => (a[metric] as number) - (b[metric] as number));
    return {
      graphic: emptyText(!sorted.length),
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (v) => `${fmt(Number(v))} ${m.unit}`,
      },
      grid: { left: 12, right: 78, top: 16, bottom: 24, containLabel: true },
      xAxis: {
        type: 'value',
        axisLabel: { formatter: (v: number) => (m.digits ? formatDecimal(v, 0) : compact(v)) },
        splitLine: SPLIT,
      },
      yAxis: { type: 'category', data: sorted.map((r) => r.kabkot) },
      series: [
        {
          name: m.label,
          type: 'bar',
          barMaxWidth: 24,
          label: {
            show: true,
            position: 'right',
            fontSize: 11,
            color: '#334155',
            formatter: (p: unknown) => fmt((p as { value: number }).value),
          },
          data: sorted.map((r) => {
            const v = r[metric] as number;
            return {
              value: v,
              itemStyle: {
                color: isKrg(r.kabkot) ? '#f39200' : m.bar,
                borderRadius: v < 0 ? [6, 0, 0, 6] : [0, 6, 6, 0],
              },
            };
          }),
        },
      ],
    };
  }, [kabkotRows, metric]);

  // ---------- Wisnus bulanan ----------
  const wisnusYears = useMemo(() => monthYears(wisnus), [wisnus]);
  const wisnusMonthly = useMemo(
    () =>
      wisnus
        .filter(
          (r) =>
            isKrg(r.kabkot) && r.bulan_num <= 12 && (wisnusYear === 'Semua' || r.tahun === Number(wisnusYear)),
        )
        .sort((a, b) => a.tahun - b.tahun || a.bulan_num - b.bulan_num),
    [wisnus, wisnusYear],
  );

  const wisnusOption = useMemo<EChartsOption>(
    () => ({
      graphic: emptyText(!wisnusMonthly.length),
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: unknown) => {
          const first = (params as Array<{ dataIndex: number }>)[0];
          const r = first ? wisnusMonthly[first.dataIndex] : undefined;
          if (!r) return '';
          const t = r.wisnus_tujuan;
          const a = r.wisnus_asal;
          return `<b>${r.bulan} ${r.tahun}</b><br/>Tujuan: <b>${show(t, formatInt)}</b> perjalanan<br/>Asal: <b>${show(a, formatInt)}</b> perjalanan<br/>Net Wisnus: <b>${show(net(t, a), (v) => signed(v, formatInt))}</b><br/>Rasio Tujuan/Asal: <b>${t != null && a ? `${formatDecimal(t / a, 2)}x` : '-'}</b>`;
        },
      },
      legend: LEGEND,
      grid: { left: 16, right: 16, top: 40, bottom: 70, containLabel: true },
      dataZoom: monthZoom(wisnusMonthly.length),
      xAxis: {
        type: 'category',
        data: wisnusMonthly.map((r) => periodLabel(r.tahun, r.bulan_num)),
        axisLabel: { fontSize: 10 },
      },
      yAxis: { type: 'value', axisLabel: { formatter: (v: number) => compact(v) }, splitLine: SPLIT },
      series: [
        {
          name: 'Wisnus Tujuan',
          type: 'bar',
          barMaxWidth: 16,
          itemStyle: { color: '#005baa', borderRadius: [4, 4, 0, 0] },
          data: wisnusMonthly.map((r) => r.wisnus_tujuan),
        },
        {
          name: 'Wisnus Asal',
          type: 'bar',
          barMaxWidth: 16,
          itemStyle: { color: '#68b92e', borderRadius: [4, 4, 0, 0] },
          data: wisnusMonthly.map((r) => r.wisnus_asal),
        },
        line(
          'Net Wisnus (Tujuan − Asal)',
          '#f39200',
          wisnusMonthly.map((r) => net(r.wisnus_tujuan, r.wisnus_asal)),
        ),
      ],
    }),
    [wisnusMonthly],
  );

  // ---------- TPK bulanan ----------
  const tpkYears = useMemo(() => monthYears(tpk), [tpk]);
  const tpkSeries = useMemo(() => tpkMonthly(tpk, tpkYear), [tpk, tpkYear]);

  const tpkOption = useMemo<EChartsOption>(
    () => ({
      graphic: emptyText(!tpkSeries.some((p) => p.krg?.tpk_gabungan != null || p.bali?.tpk_gabungan != null)),
      tooltip: { trigger: 'axis', valueFormatter: (v) => (v == null ? '-' : pct(Number(v))) },
      legend: LEGEND,
      grid: { left: 16, right: 16, top: 40, bottom: 70, containLabel: true },
      dataZoom: monthZoom(tpkSeries.length),
      xAxis: { type: 'category', data: tpkSeries.map((p) => p.label), axisLabel: { fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { formatter: '{value}%' }, splitLine: SPLIT },
      series: [
        line('TPK Gabungan Karangasem', '#005baa', tpkSeries.map((p) => p.krg?.tpk_gabungan)),
        line('TPK Gabungan Provinsi Bali', '#f39200', tpkSeries.map((p) => p.bali?.tpk_gabungan), true),
      ],
    }),
    [tpkSeries],
  );

  // ---------- Kapasitas akomodasi ----------
  const krgAkom = useMemo(() => akom.filter((r) => isKrg(r.kabkot)).sort((a, b) => a.tahun - b.tahun), [akom]);

  const akomTrenOption = useMemo<EChartsOption>(() => {
    const kb = `${kapasitas}_bintang` as const;
    const kn = `${kapasitas}_nonbintang` as const;
    const label = KAPASITAS[kapasitas];
    const series: (BarSeriesOption | LineSeriesOption)[] = [
      {
        name: `${label} Hotel Bintang`,
        type: 'bar',
        stack: 'kapasitas',
        barMaxWidth: 28,
        itemStyle: { color: '#005baa' },
        data: krgAkom.map((r) => r[kb]),
      },
      {
        name: `${label} Nonbintang`,
        type: 'bar',
        stack: 'kapasitas',
        barMaxWidth: 28,
        itemStyle: { color: '#68b92e', borderRadius: [5, 5, 0, 0] },
        data: krgAkom.map((r) => r[kn]),
      },
    ];
    if (kapasitas !== 'usaha') {
      series.push({ ...line('Jumlah Usaha Akomodasi', '#f39200', krgAkom.map((r) => r.total_usaha)), yAxisIndex: 1 });
    }
    return {
      graphic: emptyText(!krgAkom.length),
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (v) => (v == null ? '-' : formatInt(Number(v))),
      },
      legend: LEGEND,
      grid: { left: 24, right: 24, top: 52, bottom: 24, containLabel: true },
      xAxis: { type: 'category', data: krgAkom.map((r) => String(r.tahun)) },
      yAxis: [
        { type: 'value', name: label, nameGap: 14, nameTextStyle: AXIS_NAME, splitLine: SPLIT },
        {
          type: 'value',
          name: 'Usaha',
          nameGap: 14,
          nameTextStyle: AXIS_NAME,
          splitLine: { show: false },
          show: kapasitas !== 'usaha',
        },
      ],
      series,
    };
  }, [krgAkom, kapasitas]);

  const akomBaliRows = useMemo(
    () =>
      akomNow
        .filter((r) => !isBali(r.kabkot) && r.total_kamar != null)
        .sort((a, b) => (a.total_kamar ?? 0) - (b.total_kamar ?? 0)),
    [akomNow],
  );
  
  const akomBaliOption = useMemo<EChartsOption>(
    () => ({
      graphic: emptyText(!akomBaliRows.length),



       

      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (v) => (v == null ? '-' : `${formatInt(Number(v))} kamar`),
      },
      legend: LEGEND,
      grid: { left: 12, right: 24, top: 36, bottom: 24, containLabel: true },
      xAxis: { type: 'value', axisLabel: { formatter: (v: number) => compact(v) }, splitLine: SPLIT },
      yAxis: {
        type: 'category',
        data: akomBaliRows.map((r) => r.kabkot),
        axisLabel: {
          formatter: (v: string) => (isKrg(v) ? `{krg|${v}}` : v),
          rich: { krg: { fontWeight: 'bold', color: '#c2410c' } },
        },
      },
      series: [
        {
          name: 'Kamar Hotel Bintang',
          type: 'bar',
          stack: 'kamar',
          barMaxWidth: 22,
          itemStyle: { color: '#005baa' },
          data: akomBaliRows.map((r) => r.kamar_bintang),
        },
        {
          name: 'Kamar Nonbintang',
          type: 'bar',
          stack: 'kamar',
          barMaxWidth: 22,
          itemStyle: { color: '#68b92e', borderRadius: [0, 6, 6, 0] },
          data: akomBaliRows.map((r) => r.kamar_nonbintang),
        },
      ],
    }),
    [akomBaliRows],
  );

  const num = (v: Num) => show(v, formatInt);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
            Statistik Pariwisata & Akomodasi
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Wisatawan Nusantara, TPK & Akomodasi Karangasem
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="pariwisata-year" className="text-xs font-semibold text-slate-600">
            Tahun Data:
          </label>
          <select
            id="pariwisata-year"
            value={selectedYear || ''}
            disabled={!yearsDesc.length}
            onChange={(e) => setYearSel(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 focus:border-bps-blue focus:outline-none disabled:opacity-60"
          >
            {yearsDesc.length ? (
              yearsDesc.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))
            ) : (
              <option value="">Belum ada data</option>
            )}
          </select>
          <label htmlFor="pariwisata-periode" className="text-xs font-semibold text-slate-600">
            Periode:
          </label>
          <select
            id="pariwisata-periode"
            value={periode}
            onChange={(e) => setPeriodeSel(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 focus:border-bps-blue focus:outline-none"
          >
            <option value="Tahunan">Tahunan (Akumulasi / Rata-Rata)</option>
            {monthsInYear.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!hasData && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-bps-orange" />
          <div>
            <p className="text-sm font-bold text-amber-900">Data pariwisata belum tersedia</p>
            <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
              Isi tab Google Sheets <code className="font-semibold">pariwisata_wisnus</code>,{' '}
              <code className="font-semibold">pariwisata_tpk</code>, dan{' '}
              <code className="font-semibold">pariwisata_akomodasi</code> sesuai template di{' '}
              <code className="font-semibold">templates/google-sheets/</code>. KPI, peta, grafik, dan tabel di
              bawah akan terisi otomatis.
            </p>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Perjalanan Wisnus Tujuan Karangasem"
          tooltip={WISNUS_TIP}
          year={wKrg ? selectedYear : undefined}
          value={show(wKrg?.wisnus_tujuan, compact)}
          unit="perjalanan"
          sublabel={
            wKrg?.wisnus_tujuan != null && wBali?.wisnus_tujuan
              ? `Kontribusi ke Bali: ${pct((wKrg.wisnus_tujuan / wBali.wisnus_tujuan) * 100)}`
              : 'Perjalanan masuk'
          }
          delta={growth(wKrg?.wisnus_tujuan, wPrev?.wisnus_tujuan)}
          accent="blue"
          icon={<PlaneLanding className="h-5 w-5" />}
        />
        <KpiCard
          label="Perjalanan Wisnus Asal Karangasem"
          tooltip={WISNUS_TIP}
          year={wKrg ? selectedYear : undefined}
          value={show(wKrg?.wisnus_asal, compact)}
          unit="perjalanan"
          sublabel={ratio != null ? `Tujuan / Asal: ${formatDecimal(ratio, 1)}x` : 'Perjalanan keluar'}
          delta={growth(wKrg?.wisnus_asal, wPrev?.wisnus_asal)}
          accent="green"
          icon={<PlaneTakeoff className="h-5 w-5" />}
        />
        <KpiCard
          label="Net Perjalanan Wisnus"
          year={netKrg != null ? selectedYear : undefined}
          value={show(netKrg, (v) => signed(v, compact))}
          unit="perjalanan"
          sublabel="Selisih kunjungan masuk − keluar"
          accent="navy"
          icon={<ArrowLeftRight className="h-5 w-5" />}
        />
        <KpiCard
          label="TPK Gabungan"
          tooltip={TPK_TIP}
          year={tKrg ? selectedYear : undefined}
          value={show(tKrg?.tpk_gabungan, pct)}
          sublabel={tBali?.tpk_gabungan != null ? `Bali: ${pct(tBali.tpk_gabungan)}` : 'Tingkat Penghunian Kamar'}
          delta={
            tKrg?.tpk_gabungan != null && tPrev?.tpk_gabungan != null
              ? { ...formatDelta(tKrg.tpk_gabungan, tPrev.tpk_gabungan, ' persen poin'), positiveIsGood: true }
              : undefined
          }
          accent="orange"
          icon={<Hotel className="h-5 w-5" />}
        />
      </div>

    

      {/* Peta se-Bali + Peringkat */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          className="lg:col-span-6"
          title={`Peta ${info.label} (${periodeShort})`}
          onExportPng={() => mapRef.current?.exportPng(`peta-pariwisata-${metric}-${selectedYear}`)}
          onExportCsv={() => downloadAsCsv(`pariwisata_bali_${selectedYear}.csv`, kabkotRows)}
          controls={
            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value as Metric)}
              aria-label="Pilih indikator peta"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
            >
              {(Object.keys(METRICS) as Metric[]).map((m) => (
                <option key={m} value={m}>
                  {METRICS[m].short}
                </option>
              ))}
            </select>
          }
        >
          <ChoroplethMap
            chartRef={mapRef}
            mapId="bali-kabkot"
            geoUrl="geo/bali-kabkot.geojson"
            data={mapData}
            unit={info.unit}
            valueDigits={info.digits}
            colorRange={info.colors}
            centerZero={metric === 'net_wisnus'}
            height={360}
          />
        </ChartCard>

        <ChartCard
          className="lg:col-span-6"
          title={`Peringkat ${info.label} se-Bali (${periodeText})`}
          onExportPng={() => rankRef.current?.exportPng(`peringkat-pariwisata-${metric}-${selectedYear}`)}
          onExportCsv={() => downloadAsCsv(`peringkat_pariwisata_${selectedYear}.csv`, kabkotRows)}
        >
          <EChartBox ref={rankRef} option={rankOption} height={360} />
        </ChartCard>
      </div>

      {/* Dinamika bulanan Wisnus */}
      <ChartCard
        title="Tren Bulanan Perjalanan Wisnus Karangasem: Tujuan vs Asal"
        onExportPng={() => wisnusRef.current?.exportPng('tren-wisnus-bulanan-karangasem')}
        onExportCsv={() => downloadAsCsv('wisnus_bulanan_karangasem.csv', wisnusMonthly)}
        controls={<YearSelect value={wisnusYear} onChange={setWisnusYear} years={wisnusYears} />}
      >
        <EChartBox ref={wisnusRef} option={wisnusOption} height={360} />
        <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-sky-50 px-3 py-2 text-xs font-medium text-bps-navy">
          <MoveHorizontal className="h-4 w-4 shrink-0 text-bps-blue" />
          Tarik ujung slider biru di bawah grafik (atau scroll pada grafik) untuk memilih rentang bulan.
        </p>
      </ChartCard>

      {/* TPK */}
      <ChartCard
        title="Tren Bulanan TPK Kabupaten Karangasem vs Provinsi Bali"
        onExportPng={() => tpkRef.current?.exportPng('tren-tpk-karangasem-bali')}
        onExportCsv={() =>
          downloadAsCsv(
            'tpk_bulanan_karangasem_bali.csv',
            tpkSeries.map((p) => ({
              periode: p.label,
              tpk_gabungan_karangasem: p.krg?.tpk_gabungan ?? null,
              tpk_gabungan_bali: p.bali?.tpk_gabungan ?? null,
            })),
          )
        }
        controls={<YearSelect value={tpkYear} onChange={setTpkYear} years={tpkYears} />}
      >
        <EChartBox ref={tpkRef} option={tpkOption} height={360} />
      </ChartCard>

      {/* Kapasitas akomodasi */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Tren Kapasitas Akomodasi Karangasem (Tahunan)"
          onExportPng={() => akomTrenRef.current?.exportPng(`tren-akomodasi-${kapasitas}-karangasem`)}
          onExportCsv={() => downloadAsCsv('akomodasi_karangasem.csv', krgAkom)}
          controls={
            <select
              value={kapasitas}
              onChange={(e) => setKapasitas(e.target.value as Kapasitas)}
              aria-label="Pilih ukuran kapasitas"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
            >
              {(Object.keys(KAPASITAS) as Kapasitas[]).map((k) => (
                <option key={k} value={k}>
                  {KAPASITAS[k]}
                </option>
              ))}
            </select>
          }
        >
          <EChartBox ref={akomTrenRef} option={akomTrenOption} height={340} />
        </ChartCard>

        <ChartCard
          title={`Kapasitas Kamar Akomodasi se-Bali${akomYear ? ` (${akomYear})` : ''}`}
          onExportPng={() => akomBaliRef.current?.exportPng(`kamar-akomodasi-bali-${akomYear}`)}
          onExportCsv={() => downloadAsCsv(`akomodasi_bali_${akomYear}.csv`, akomNow)}
        >
          <EChartBox ref={akomBaliRef} option={akomBaliOption} height={340} />
        </ChartCard>
      </div>

      {/* Tabel pembanding */}
      <ChartCard
        title={`Tabel Pembanding Pariwisata se-Bali (${periodeText})`}
        subtitle={akomYear ? `Kolom akomodasi memakai data tahun ${akomYear}` : undefined}
        onExportCsv={() => downloadAsCsv(`tabel_pariwisata_bali_${selectedYear}.csv`, tableRows)}
      >
        <ResponsiveTable
          rows={tableRows}
          searchableKeys={['kabkot']}
          searchPlaceholder="Cari Kabupaten/Kota..."
          highlightRow={(r) => isKrg(r.kabkot)}
          columns={[
            { key: 'kabkot', label: 'Kabupaten / Kota' },
            { key: 'wisnus_tujuan', label: 'Wisnus Tujuan', align: 'right', render: (r) => num(r.wisnus_tujuan) },
            { key: 'wisnus_asal', label: 'Wisnus Asal', align: 'right', render: (r) => num(r.wisnus_asal) },
            {
              key: 'net_wisnus',
              label: 'Net Wisnus',
              align: 'right',
              render: (r) => show(r.net_wisnus, (v) => signed(v, formatInt)),
            },
            {
              key: 'tpk_gabungan',
              label: 'TPK Gabungan (%)',
              align: 'right',
              render: (r) => (
                <span className="font-semibold text-bps-navy">{show(r.tpk_gabungan, (v) => formatDecimal(v))}</span>
              ),
            },
            { key: 'total_usaha', label: 'Total Usaha', align: 'right', render: (r) => num(r.total_usaha) },
            { key: 'total_kamar', label: 'Total Kamar', align: 'right', render: (r) => num(r.total_kamar) },
            {
              key: 'total_tempat_tidur',
              label: 'Tempat Tidur',
              align: 'right',
              render: (r) => num(r.total_tempat_tidur),
            },
          ]}
        />
      </ChartCard>

      <GlosariumCard keywords={['wisnus', 'tpk', 'vhts']} />
    </div>
  );
}
