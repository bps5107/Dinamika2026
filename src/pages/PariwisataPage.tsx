import { useMemo, useRef, useState } from 'react';
import type { BarSeriesOption, EChartsOption, LineSeriesOption } from 'echarts';
import {
  ArrowLeftRight,
  BedDouble,
  Globe,
  Hotel,
  Info,
  MoveHorizontal,
  PlaneLanding,
  PlaneTakeoff,
  UtensilsCrossed,
} from 'lucide-react';
import { ChartCard } from '../components/ChartCard';
import { ChoroplethMap } from '../components/ChoroplethMap';
import { EChartBox, type EChartBoxHandle } from '../components/EChartBox';
import { GlosariumCard } from '../components/GlosariumCard';
import { DeltaBadge, KpiCard } from '../components/KpiCard';
import { ResponsiveTable } from '../components/ResponsiveTable';
import { kodeRank } from '../services/dinamikaLoader';
import { downloadAsCsv } from '../services/sheetsService';
import type { DinamikaDataset, PariwisataTpkRow } from '../types/data';
import { atYear, formatDecimal, formatDelta, formatGrowth, formatInt, formatPercent } from '../utils/format';
import { aggregatePeriod, BULAN, findKabkot, TAMU_KEYS, TPK_KEYS, WISNUS_KEYS } from '../utils/pariwisata';

interface Props {
  dataset: DinamikaDataset;
}

type Num = number | null | undefined;
type Metric =
  | 'wisnus_tujuan'
  | 'wisnus_asal'
  | 'net_wisnus'
  | 'tpk_gabungan'
  | 'rlmt_gabungan'
  | 'tamu_asing'
  | 'total_kamar';
type Kapasitas = 'kamar' | 'usaha' | 'tempat_tidur';

interface KabkotRow {
  kabkot: string;
  wisnus_tujuan: number | null;
  wisnus_asal: number | null;
  net_wisnus: number | null;
  tpk_gabungan: number | null;
  rlmt_gabungan: number | null;
  tamu_asing: number | null;
  tamu_domestik: number | null;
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
const SLATES = ['#f1f5f9', '#cbd5e1', '#64748b', '#334155', '#0a3663'];

const METRICS: Record<Metric, { label: string; unit: string; digits: number; colors: string[]; bar: string }> = {
  wisnus_tujuan: { label: 'Wisnus Tujuan (Perjalanan)', unit: 'perjalanan', digits: 0, colors: BLUES, bar: '#005baa' },
  wisnus_asal: { label: 'Wisnus Asal (Perjalanan)', unit: 'perjalanan', digits: 0, colors: GREENS, bar: '#68b92e' },
  net_wisnus: { label: 'Net Wisnus (Tujuan − Asal)', unit: 'perjalanan', digits: 0, colors: SLATES, bar: '#0a3663' },
  tpk_gabungan: { label: 'TPK Gabungan (%)', unit: '%', digits: 2, colors: AMBERS, bar: '#005baa' },
  rlmt_gabungan: { label: 'RLMT Gabungan (Hari)', unit: 'hari', digits: 2, colors: GREENS, bar: '#68b92e' },
  tamu_asing: { label: 'Tamu Asing Menginap', unit: 'tamu', digits: 0, colors: AMBERS, bar: '#005baa' },
  total_kamar: { label: 'Total Kamar Akomodasi', unit: 'kamar', digits: 0, colors: BLUES, bar: '#0a3663' },
};

const WISMAN_KEYS = ['wisman_bali'] as const;

const KAPASITAS: Record<Kapasitas, string> = { kamar: 'Kamar', usaha: 'Usaha', tempat_tidur: 'Tempat Tidur' };

const AXIS_NAME = { fontSize: 11, color: '#64748b' };
const SPLIT = { lineStyle: { color: '#f1f5f9' } };
const LEGEND = { top: 0, textStyle: { fontSize: 11, color: '#475569' } };

const isKrg = (k: string) => k.toLowerCase() === 'karangasem';
const isBali = (k: string) => k.toLowerCase().includes('provinsi bali');
const show = (v: Num, f: (n: number) => string) => (v == null ? '-' : f(v));
const hari = (v: number) => `${formatDecimal(v)} hari`;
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

// Deret bulanan TPK/RLMT Karangasem & Provinsi Bali, urut kronologis.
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

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-3.5 w-3.5 accent-bps-blue"
      />
      {label}
    </label>
  );
}

export function PariwisataPage({ dataset }: Props) {
  const wisnus = dataset.pariwisata_wisnus.data;
  const tpk = dataset.pariwisata_tpk.data;
  const akom = dataset.pariwisata_akomodasi.data;
  const wisman = dataset.pariwisata_wisman.data;
  const hasData = wisnus.length + tpk.length + akom.length + wisman.length > 0;
  // ponytail: wisman hanya tingkat provinsi; diberi kabkot tetap agar bisa memakai aggregatePeriod yang sama.
  const wismanRows = useMemo(() => wisman.map((r) => ({ ...r, kabkot: 'Provinsi Bali' })), [wisman]);

  const yearsDesc = useMemo(
    () =>
      Array.from(new Set([...wisnus, ...tpk, ...akom, ...wisman].map((r) => r.tahun))).sort((a, b) => b - a),
    [wisnus, tpk, akom, wisman],
  );
  const [yearSel, setYearSel] = useState<number>(() => yearsDesc[0] ?? 0);
  const selectedYear = yearsDesc.includes(yearSel) ? yearSel : (yearsDesc[0] ?? 0);

  const [periodeSel, setPeriodeSel] = useState('Tahunan');
  const [metric, setMetric] = useState<Metric>('wisnus_tujuan');
  const [wisnusYear, setWisnusYear] = useState('Semua');
  const [tpkYear, setTpkYear] = useState('Semua');
  const [rlmtYear, setRlmtYear] = useState('Semua');
  const [tamuYear, setTamuYear] = useState('Semua');
  const [wismanYear, setWismanYear] = useState('Semua');
  const [showDetail, setShowDetail] = useState(false);
  const [showBaliRlmt, setShowBaliRlmt] = useState(true);
  const [kapasitas, setKapasitas] = useState<Kapasitas>('kamar');

  const mapRef = useRef<EChartBoxHandle | null>(null);
  const rankRef = useRef<EChartBoxHandle | null>(null);
  const wisnusRef = useRef<EChartBoxHandle | null>(null);
  const tpkRef = useRef<EChartBoxHandle | null>(null);
  const rlmtRef = useRef<EChartBoxHandle | null>(null);
  const tamuRef = useRef<EChartBoxHandle | null>(null);
  const wismanRef = useRef<EChartBoxHandle | null>(null);
  const akomTrenRef = useRef<EChartBoxHandle | null>(null);
  const akomBaliRef = useRef<EChartBoxHandle | null>(null);

  const monthsInYear = useMemo(() => {
    const nums = new Set(
      [...wisnus, ...tpk, ...wisman]
        .filter((r) => r.tahun === selectedYear && r.bulan_num <= 12)
        .map((r) => r.bulan_num),
    );
    return BULAN.filter((_, i) => nums.has(i + 1));
  }, [wisnus, tpk, wisman, selectedYear]);
  const periode = monthsInYear.includes(periodeSel) ? periodeSel : 'Tahunan';

  // Tahun/periode terpilih + tahun sebelumnya. Bila tahun berjalan baru YTD, pembanding YoY
  // memakai bulan yang sama pada tahun lalu (lastMonth), bukan angka Tahunan penuh.
  const agg = useMemo(() => {
    const w = aggregatePeriod(wisnus, selectedYear, periode, WISNUS_KEYS, 'sum');
    const t = aggregatePeriod(tpk, selectedYear, periode, TPK_KEYS, 'mean');
    const m = aggregatePeriod(tpk, selectedYear, periode, TAMU_KEYS, 'sum');
    const wKrg = findKabkot(w, 'karangasem');
    const tKrg = findKabkot(t, 'karangasem');
    const mKrg = findKabkot(m, 'karangasem');
    const wm = findKabkot(aggregatePeriod(wismanRows, selectedYear, periode, WISMAN_KEYS, 'sum'), 'provinsi bali');
    return {
      w,
      t,
      m,
      wKrg,
      tKrg,
      mKrg,
      wm,
      mPrev: findKabkot(
        aggregatePeriod(tpk, selectedYear - 1, periode, TAMU_KEYS, 'sum', mKrg?.lastMonth),
        'karangasem',
      ),
      wmPrev: findKabkot(
        aggregatePeriod(wismanRows, selectedYear - 1, periode, WISMAN_KEYS, 'sum', wm?.lastMonth),
        'provinsi bali',
      ),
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
  }, [wisnus, tpk, wismanRows, selectedYear, periode]);
  const { wKrg, tKrg, mKrg, wm, wBali, tBali, wPrev, tPrev, mPrev, wmPrev } = agg;

  // Akomodasi (VHTL tahunan): tahun terakhir yang tersedia ≤ tahun terpilih.
  const akomYear = useMemo(
    () => Math.max(0, ...akom.map((r) => r.tahun).filter((y) => y <= selectedYear)),
    [akom, selectedYear],
  );
  const akomNow = useMemo(() => akom.filter((r) => r.tahun === akomYear), [akom, akomYear]);

  const tableRows = useMemo<KabkotRow[]>(() => {
    const names = new Set([...agg.w.keys(), ...agg.t.keys(), ...agg.m.keys(), ...akomNow.map((r) => r.kabkot)]);
    return [...names]
      .sort((a, b) => kodeRank(a) - kodeRank(b))
      .map((kabkot) => {
        const w = agg.w.get(kabkot);
        const t = agg.t.get(kabkot);
        const m = agg.m.get(kabkot);
        const a = akomNow.find((r) => r.kabkot === kabkot);
        return {
          kabkot,
          wisnus_tujuan: w?.wisnus_tujuan ?? null,
          wisnus_asal: w?.wisnus_asal ?? null,
          net_wisnus: net(w?.wisnus_tujuan, w?.wisnus_asal),
          tpk_gabungan: t?.tpk_gabungan ?? null,
          rlmt_gabungan: t?.rlmt_gabungan ?? null,
          tamu_asing: m?.tamu_asing ?? null,
          tamu_domestik: m?.tamu_domestik ?? null,
          total_usaha: a?.total_usaha ?? null,
          total_kamar: a?.total_kamar ?? null,
          total_tempat_tidur: a?.total_tempat_tidur ?? null,
        };
      });
  }, [agg, akomNow]);
  const kabkotRows = useMemo(() => tableRows.filter((r) => !isBali(r.kabkot)), [tableRows]);

  // Konteks ekonomi: Kategori I (Akomodasi & Makan Minum) dari distribusi PDRB lapangan usaha.
  const lapusI = useMemo(
    () =>
      dataset.ekonomi_lapus.data
        .filter((r) => isKrg(r.kabkot) && r.lapangan_usaha.toLowerCase().includes('akomodasi dan makan minum'))
        .sort((a, b) => a.tahun - b.tahun),
    [dataset.ekonomi_lapus.data],
  );
  const [lapNow, lapPrev] = atYear(lapusI, selectedYear || Infinity);

  const periodeText = selectedYear ? `${periode} ${selectedYear}` : 'belum ada data';
  const netKrg = net(wKrg?.wisnus_tujuan, wKrg?.wisnus_asal);
  const ratio =
    wKrg?.wisnus_tujuan != null && wKrg.wisnus_asal ? wKrg.wisnus_tujuan / wKrg.wisnus_asal : null;
  const tpkSub =
    [
      tBali?.tpk_gabungan != null && `Bali: ${pct(tBali.tpk_gabungan)}`,
      (tKrg?.tpk_bintang != null || tKrg?.tpk_nonbintang != null) &&
        `Bintang ${show(tKrg?.tpk_bintang, pct)} · Nonbintang ${show(tKrg?.tpk_nonbintang, pct)}`,
    ]
      .filter(Boolean)
      .join(' | ') || 'Tingkat Penghunian Kamar';
  const tamuTotal = mKrg?.tamu_asing != null && mKrg.tamu_domestik != null ? mKrg.tamu_asing + mKrg.tamu_domestik : null;
  const tamuSub = mKrg
    ? `Domestik: ${show(mKrg.tamu_domestik, compact)}${
        tamuTotal ? ` | Asing ${pct(((mKrg.tamu_asing ?? 0) / tamuTotal) * 100)} dari total` : ''
      }`
    : 'Tamu asing di akomodasi (VHTS)';
  const wismanGrowth = formatGrowth(wm?.wisman_bali, wmPrev?.wisman_bali);
  const wismanSub =
    wm?.wisman_bali != null
      ? `${periodeText}${wm.note ? ` (${wm.note})` : ''}: ${formatInt(wm.wisman_bali)} kunjungan${
          wismanGrowth ? `, ${wismanGrowth.text} dibanding periode sama ${selectedYear - 1}` : ''
        }`
      : 'Kedatangan wisman melalui pintu masuk Bali (bandara & pelabuhan laut)';
  const notes = [
    wKrg?.note && `Wisnus: ${wKrg.note}`,
    tKrg?.note && `TPK/RLMT: ${tKrg.note}`,
    mKrg?.note && `Tamu: ${mKrg.note}`,
    wm?.note && `Wisman Bali: ${wm.note}`,
    akomYear > 0 && `Akomodasi: ${akomYear}`,
  ]
    .filter(Boolean)
    .join(' · ');

  // ---------- Peta & Peringkat ----------
  const info = METRICS[metric];

  const mapData = useMemo(
    () =>
      kabkotRows
        .filter((r) => r[metric] != null)
        .map((r) => ({
          name: r.kabkot,
          value: r[metric] as number,
          extra: `Wisnus Tujuan: ${show(r.wisnus_tujuan, formatInt)}<br/>Wisnus Asal: ${show(r.wisnus_asal, formatInt)}<br/>TPK Gabungan: ${show(r.tpk_gabungan, pct)}<br/>RLMT: ${show(r.rlmt_gabungan, hari)}<br/>Tamu Asing: ${show(r.tamu_asing, formatInt)}<br/>Total Kamar: ${show(r.total_kamar, formatInt)}`,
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

  // ---------- TPK & RLMT bulanan ----------
  const tpkYears = useMemo(() => monthYears(tpk), [tpk]);
  const tpkSeries = useMemo(() => tpkMonthly(tpk, tpkYear), [tpk, tpkYear]);
  const rlmtSeries = useMemo(() => tpkMonthly(tpk, rlmtYear), [tpk, rlmtYear]);
  const hasTpkDetail = tpkSeries.some((p) => p.krg?.tpk_bintang != null || p.krg?.tpk_nonbintang != null);

  const tpkOption = useMemo<EChartsOption>(
    () => ({
      graphic: emptyText(!tpkSeries.some((p) => p.krg?.tpk_gabungan != null || p.bali?.tpk_gabungan != null)),
      tooltip: { trigger: 'axis', valueFormatter: (v) => (v == null ? '-' : pct(Number(v))) },
      legend: LEGEND,
      grid: { left: 16, right: 16, top: showDetail ? 58 : 40, bottom: 70, containLabel: true },
      dataZoom: monthZoom(tpkSeries.length),
      xAxis: { type: 'category', data: tpkSeries.map((p) => p.label), axisLabel: { fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { formatter: '{value}%' }, splitLine: SPLIT },
      series: [
        line('TPK Gabungan Karangasem', '#005baa', tpkSeries.map((p) => p.krg?.tpk_gabungan)),
        line('TPK Gabungan Provinsi Bali', '#f39200', tpkSeries.map((p) => p.bali?.tpk_gabungan), true),
        ...(showDetail && hasTpkDetail
          ? [
              line('TPK Hotel Bintang', '#68b92e', tpkSeries.map((p) => p.krg?.tpk_bintang)),
              line('TPK Hotel Nonbintang', '#0a3663', tpkSeries.map((p) => p.krg?.tpk_nonbintang)),
            ]
          : []),
      ],
    }),
    [tpkSeries, showDetail, hasTpkDetail],
  );

  const rlmtOption = useMemo<EChartsOption>(
    () => ({
      graphic: emptyText(
        !rlmtSeries.some(
          (p) => p.krg?.rlmt_gabungan != null || p.krg?.rlmt_asing != null || p.krg?.rlmt_domestik != null,
        ),
      ),
      tooltip: { trigger: 'axis', valueFormatter: (v) => (v == null ? '-' : hari(Number(v))) },
      legend: LEGEND,
      grid: { left: 16, right: 16, top: 58, bottom: 70, containLabel: true },
      dataZoom: monthZoom(rlmtSeries.length),
      xAxis: { type: 'category', data: rlmtSeries.map((p) => p.label), axisLabel: { fontSize: 10 } },
      yAxis: { type: 'value', name: 'Hari', nameGap: 14, nameTextStyle: AXIS_NAME, splitLine: SPLIT },
      series: [
        line('Gabungan Karangasem', '#005baa', rlmtSeries.map((p) => p.krg?.rlmt_gabungan)),
        line('Tamu Asing', '#68b92e', rlmtSeries.map((p) => p.krg?.rlmt_asing)),
        line('Tamu Domestik', '#0a3663', rlmtSeries.map((p) => p.krg?.rlmt_domestik)),
        ...(showBaliRlmt
          ? [line('Gabungan Provinsi Bali', '#f39200', rlmtSeries.map((p) => p.bali?.rlmt_gabungan), true)]
          : []),
      ],
    }),
    [rlmtSeries, showBaliRlmt],
  );

  // ---------- Tamu asing/domestik (VHTS) & kunjungan wisman Bali ----------
  const tamuSeries = useMemo(
    () => tpkMonthly(tpk, tamuYear).filter((p) => p.krg?.tamu_asing != null || p.krg?.tamu_domestik != null),
    [tpk, tamuYear],
  );

  const tamuOption = useMemo<EChartsOption>(() => {
    const share = (r?: PariwisataTpkRow) =>
      r?.tamu_asing != null && r.tamu_domestik != null && r.tamu_asing + r.tamu_domestik > 0
        ? (r.tamu_asing / (r.tamu_asing + r.tamu_domestik)) * 100
        : null;
    return {
      graphic: emptyText(!tamuSeries.length),
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: unknown) => {
          const first = (params as Array<{ dataIndex: number }>)[0];
          const p = first ? tamuSeries[first.dataIndex] : undefined;
          if (!p) return '';
          const r = p.krg;
          return `<b>${p.label}</b><br/>Tamu Asing: <b>${show(r?.tamu_asing, formatInt)}</b><br/>Tamu Domestik: <b>${show(r?.tamu_domestik, formatInt)}</b><br/>Pangsa Tamu Asing: <b>${show(share(r), pct)}</b>`;
        },
      },
      legend: LEGEND,
      grid: { left: 16, right: 16, top: 40, bottom: 70, containLabel: true },
      dataZoom: monthZoom(tamuSeries.length),
      xAxis: { type: 'category', data: tamuSeries.map((p) => p.label), axisLabel: { fontSize: 10 } },
      yAxis: [
        { type: 'value', axisLabel: { formatter: (v: number) => compact(v) }, splitLine: SPLIT },
        { type: 'value', min: 0, max: 100, axisLabel: { formatter: '{value}%' }, splitLine: { show: false } },
      ],
      series: [
        {
          name: 'Tamu Asing',
          type: 'bar',
          stack: 'tamu',
          barMaxWidth: 18,
          itemStyle: { color: '#005baa' },
          data: tamuSeries.map((p) => p.krg?.tamu_asing ?? null),
        },
        {
          name: 'Tamu Domestik',
          type: 'bar',
          stack: 'tamu',
          barMaxWidth: 18,
          itemStyle: { color: '#68b92e', borderRadius: [4, 4, 0, 0] },
          data: tamuSeries.map((p) => p.krg?.tamu_domestik ?? null),
        },
        { ...line('Pangsa Tamu Asing (%)', '#f39200', tamuSeries.map((p) => share(p.krg))), yAxisIndex: 1 },
      ],
    };
  }, [tamuSeries]);

  const wismanYears = useMemo(
    () => Array.from(new Set(wisman.filter((r) => r.bulan_num <= 12).map((r) => r.tahun))).sort((a, b) => b - a),
    [wisman],
  );
  const wismanMonthly = useMemo(
    () =>
      wisman
        .filter((r) => r.bulan_num <= 12 && (wismanYear === 'Semua' || r.tahun === Number(wismanYear)))
        .sort((a, b) => a.tahun - b.tahun || a.bulan_num - b.bulan_num),
    [wisman, wismanYear],
  );

  const wismanOption = useMemo<EChartsOption>(
    () => ({
      graphic: emptyText(!wismanMonthly.length),
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (v) => (v == null ? '-' : `${formatInt(Number(v))} kunjungan`),
      },
      grid: { left: 16, right: 16, top: 20, bottom: 70, containLabel: true },
      dataZoom: monthZoom(wismanMonthly.length),
      xAxis: {
        type: 'category',
        data: wismanMonthly.map((r) => periodLabel(r.tahun, r.bulan_num)),
        axisLabel: { fontSize: 10 },
      },
      yAxis: { type: 'value', axisLabel: { formatter: (v: number) => compact(v) }, splitLine: SPLIT },
      series: [
        {
          name: 'Kunjungan Wisman ke Bali',
          type: 'bar',
          barMaxWidth: 18,
          itemStyle: { color: '#0a3663', borderRadius: [4, 4, 0, 0] },
          data: wismanMonthly.map((r) => r.wisman_bali),
        },
      ],
    }),
    [wismanMonthly],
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
  const kamarKrg = akomNow.find((r) => isKrg(r.kabkot))?.total_kamar ?? null;
  const kamarBali =
    akomNow.find((r) => isBali(r.kabkot))?.total_kamar ??
    (akomBaliRows.length ? akomBaliRows.reduce((s, r) => s + (r.total_kamar ?? 0), 0) : null);
  const shareKamar = kamarKrg != null && kamarBali ? (kamarKrg / kamarBali) * 100 : null;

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
      yAxis: { type: 'category', data: akomBaliRows.map((r) => r.kabkot) },
      series: [
        {
          name: 'Kamar Hotel Bintang',
          type: 'bar',
          stack: 'kamar',
          barMaxWidth: 22,
          itemStyle: { color: '#005baa' },
          data: akomBaliRows.map((r) => ({
            value: r.kamar_bintang,
            itemStyle: isKrg(r.kabkot) ? { color: '#f39200' } : undefined,
          })),
        },
        {
          name: 'Kamar Nonbintang',
          type: 'bar',
          stack: 'kamar',
          barMaxWidth: 22,
          itemStyle: { color: '#68b92e', borderRadius: [0, 6, 6, 0] },
          data: akomBaliRows.map((r) => ({
            value: r.kamar_nonbintang,
            itemStyle: isKrg(r.kabkot) ? { color: '#fbbf24', borderRadius: [0, 6, 6, 0] } : undefined,
          })),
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
            Wisatawan Nusantara, TPK, RLMT & Akomodasi Karangasem
          </h1>
          {hasData && (
            <p className="mt-1 text-xs text-slate-500">
              Periode: <span className="font-semibold text-slate-700">{periodeText}</span>
              {notes && <> · {notes}</>}
            </p>
          )}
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
              <code className="font-semibold">pariwisata_tpk</code>,{' '}
              <code className="font-semibold">pariwisata_akomodasi</code>, dan{' '}
              <code className="font-semibold">pariwisata_wisman</code> sesuai template di{' '}
              <code className="font-semibold">templates/google-sheets/</code>. KPI, peta, grafik, dan tabel di
              bawah akan terisi otomatis.
            </p>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          label="Wisnus Tujuan Karangasem"
          year={wKrg ? selectedYear : undefined}
          value={show(wKrg?.wisnus_tujuan, compact)}
          sublabel={
            wKrg?.wisnus_tujuan != null && wBali?.wisnus_tujuan
              ? `Pangsa Bali: ${pct((wKrg.wisnus_tujuan / wBali.wisnus_tujuan) * 100)}`
              : 'Perjalanan masuk'
          }
          delta={growth(wKrg?.wisnus_tujuan, wPrev?.wisnus_tujuan)}
          accent="blue"
          icon={<PlaneLanding className="h-5 w-5" />}
        />
        <KpiCard
          label="Wisnus Asal Karangasem"
          year={wKrg ? selectedYear : undefined}
          value={show(wKrg?.wisnus_asal, compact)}
          sublabel={ratio != null ? `Tujuan / Asal: ${formatDecimal(ratio, 1)}x` : 'Perjalanan keluar'}
          delta={growth(wKrg?.wisnus_asal, wPrev?.wisnus_asal)}
          accent="green"
          icon={<PlaneTakeoff className="h-5 w-5" />}
        />
        <KpiCard
          label="Net Perjalanan Wisnus"
          year={netKrg != null ? selectedYear : undefined}
          value={show(netKrg, (v) => signed(v, compact))}
          sublabel="Tujuan dikurangi Asal"
          accent="navy"
          icon={<ArrowLeftRight className="h-5 w-5" />}
        />
        <KpiCard
          label="TPK Gabungan"
          year={tKrg ? selectedYear : undefined}
          value={show(tKrg?.tpk_gabungan, pct)}
          sublabel={tpkSub}
          delta={
            tKrg?.tpk_gabungan != null && tPrev?.tpk_gabungan != null
              ? { ...formatDelta(tKrg.tpk_gabungan, tPrev.tpk_gabungan, ' persen poin'), positiveIsGood: true }
              : undefined
          }
          accent="orange"
          icon={<Hotel className="h-5 w-5" />}
        />
        <KpiCard
          label="Rata-Rata Lama Menginap (RLMT)"
          year={tKrg ? selectedYear : undefined}
          value={show(tKrg?.rlmt_gabungan, hari)}
          sublabel={`Asing: ${show(tKrg?.rlmt_asing, hari)} | Domestik: ${show(tKrg?.rlmt_domestik, hari)}`}
          accent="blue"
          icon={<BedDouble className="h-5 w-5" />}
        />
        <KpiCard
          label="Tamu Asing Menginap"
          year={mKrg ? selectedYear : undefined}
          value={show(mKrg?.tamu_asing, compact)}
          sublabel={tamuSub}
          delta={growth(mKrg?.tamu_asing, mPrev?.tamu_asing)}
          accent="green"
          icon={<Globe className="h-5 w-5" />}
        />
      </div>

      {/* Konteks ekonomi (Kategori I PDRB) */}
      {lapNow && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-sky-200/80 bg-sky-50/60 px-4 py-3 text-sm text-slate-700">
          <UtensilsCrossed className="h-4 w-4 shrink-0 text-bps-blue" />
          <span className="font-bold text-bps-navy">Konteks Ekonomi</span>
          <span className="min-w-[16rem] flex-1">
            Kategori I — Penyediaan Akomodasi dan Makan Minum menyumbang{' '}
            <b className="text-bps-blue">{pct(lapNow.distribusi_persen)}</b> PDRB ADHB Kabupaten Karangasem (
            {lapNow.tahun})
            {lapPrev && (
              <>
                {' '}
                dibanding {pct(lapPrev.distribusi_persen)} pada {lapPrev.tahun}
              </>
            )}
            .
          </span>
          {lapPrev && (
            <span className="text-xs">
              <DeltaBadge
                delta={{
                  ...formatDelta(lapNow.distribusi_persen, lapPrev.distribusi_persen, ' persen poin'),
                  positiveIsGood: true,
                }}
              />
            </span>
          )}
        </div>
      )}

      {/* Peta se-Bali + Peringkat */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          className="lg:col-span-6"
          title={`Peta ${info.label} se-Bali (${periodeText})`}
          subtitle="Peta resmi BPS Provinsi Bali — pilih indikator di sisi kanan"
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
                  {METRICS[m].label}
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
            height={360}
          />
        </ChartCard>

        <ChartCard
          className="lg:col-span-6"
          title={`Peringkat ${info.label} 9 Kabupaten/Kota se-Bali (${periodeText})`}
          subtitle="Batang oranye: Kabupaten Karangasem"
          onExportPng={() => rankRef.current?.exportPng(`peringkat-pariwisata-${metric}-${selectedYear}`)}
          onExportCsv={() => downloadAsCsv(`peringkat_pariwisata_${selectedYear}.csv`, kabkotRows)}
        >
          <EChartBox ref={rankRef} option={rankOption} height={360} />
        </ChartCard>
      </div>

      {/* Dinamika bulanan Wisnus */}
      <ChartCard
        title="Tren Bulanan Perjalanan Wisnus Karangasem: Tujuan vs Asal"
        subtitle="Batang: perjalanan wisnus tujuan & asal | Garis oranye: Net Wisnus (Tujuan − Asal)"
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

      {/* TPK & RLMT */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Tren Bulanan TPK Kabupaten Karangasem vs Provinsi Bali"
          subtitle="Garis biru: TPK Gabungan Karangasem | Putus-putus oranye: Provinsi Bali (%)"
          onExportPng={() => tpkRef.current?.exportPng('tren-tpk-karangasem-bali')}
          onExportCsv={() =>
            downloadAsCsv(
              'tpk_bulanan_karangasem_bali.csv',
              tpkSeries.map((p) => ({
                periode: p.label,
                tpk_gabungan_karangasem: p.krg?.tpk_gabungan ?? null,
                tpk_bintang_karangasem: p.krg?.tpk_bintang ?? null,
                tpk_nonbintang_karangasem: p.krg?.tpk_nonbintang ?? null,
                tpk_gabungan_bali: p.bali?.tpk_gabungan ?? null,
              })),
            )
          }
          controls={<YearSelect value={tpkYear} onChange={setTpkYear} years={tpkYears} />}
        >
          {hasTpkDetail && (
            <div className="mb-2">
              <Toggle checked={showDetail} onChange={setShowDetail} label="Tampilkan Bintang & Nonbintang" />
            </div>
          )}
          <EChartBox ref={tpkRef} option={tpkOption} height={340} />
        </ChartCard>

        <ChartCard
          title="Perkembangan Rata-Rata Lama Menginap Tamu (RLMT)"
          subtitle="Tamu asing, domestik & gabungan Karangasem (hari/malam)"
          onExportPng={() => rlmtRef.current?.exportPng('tren-rlmt-karangasem')}
          onExportCsv={() =>
            downloadAsCsv(
              'rlmt_bulanan_karangasem.csv',
              rlmtSeries.map((p) => ({
                periode: p.label,
                rlmt_gabungan_karangasem: p.krg?.rlmt_gabungan ?? null,
                rlmt_asing_karangasem: p.krg?.rlmt_asing ?? null,
                rlmt_domestik_karangasem: p.krg?.rlmt_domestik ?? null,
                rlmt_gabungan_bali: p.bali?.rlmt_gabungan ?? null,
              })),
            )
          }
          controls={<YearSelect value={rlmtYear} onChange={setRlmtYear} years={tpkYears} />}
        >
          <div className="mb-2">
            <Toggle checked={showBaliRlmt} onChange={setShowBaliRlmt} label="Tampilkan pembanding Provinsi Bali" />
          </div>
          <EChartBox ref={rlmtRef} option={rlmtOption} height={340} />
        </ChartCard>
      </div>

      {/* Wisatawan mancanegara: tamu asing Karangasem (VHTS) & kunjungan wisman Bali (pintu masuk) */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Tren Bulanan Tamu Menginap Karangasem: Asing vs Domestik"
          subtitle="Batang: jumlah tamu menginap di akomodasi | Garis oranye: pangsa tamu asing (%, sumbu kanan)"
          onExportPng={() => tamuRef.current?.exportPng('tren-tamu-asing-domestik-karangasem')}
          onExportCsv={() =>
            downloadAsCsv(
              'tamu_bulanan_karangasem.csv',
              tamuSeries.map((p) => ({
                periode: p.label,
                tamu_asing: p.krg?.tamu_asing ?? null,
                tamu_domestik: p.krg?.tamu_domestik ?? null,
              })),
            )
          }
          controls={<YearSelect value={tamuYear} onChange={setTamuYear} years={tpkYears} />}
        >
          <EChartBox ref={tamuRef} option={tamuOption} height={340} />
        </ChartCard>

        <ChartCard
          title="Kunjungan Wisatawan Mancanegara ke Bali"
          subtitle={wismanSub}
          onExportPng={() => wismanRef.current?.exportPng('kunjungan-wisman-bali')}
          onExportCsv={() => downloadAsCsv('wisman_bali_bulanan.csv', wismanMonthly)}
          controls={<YearSelect value={wismanYear} onChange={setWismanYear} years={wismanYears} />}
        >
          <EChartBox ref={wismanRef} option={wismanOption} height={340} />
          <p className="mt-2 text-[11px] text-slate-400">
            Tingkat Provinsi Bali menurut pintu masuk; data wisman tidak tersedia per kabupaten/kota. Untuk
            Karangasem, gunakan jumlah tamu asing yang menginap (grafik kiri).
          </p>
        </ChartCard>
      </div>

      {/* Kapasitas akomodasi */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Tren Kapasitas Akomodasi Karangasem (Tahunan)"
          subtitle={
            kapasitas === 'usaha'
              ? 'Jumlah usaha akomodasi hotel bintang vs nonbintang'
              : `Jumlah ${KAPASITAS[kapasitas].toLowerCase()} (batang) & jumlah usaha akomodasi (garis, sumbu kanan)`
          }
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
          subtitle={
            shareKamar != null
              ? `Karangasem: ${num(kamarKrg)} kamar = ${pct(shareKamar)} dari total kamar Bali`
              : 'Kamar hotel bintang vs nonbintang menurut kabupaten/kota'
          }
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
            {
              key: 'rlmt_gabungan',
              label: 'RLMT (Hari)',
              align: 'right',
              render: (r) => show(r.rlmt_gabungan, (v) => formatDecimal(v)),
            },
            { key: 'tamu_asing', label: 'Tamu Asing', align: 'right', render: (r) => num(r.tamu_asing) },
            { key: 'tamu_domestik', label: 'Tamu Domestik', align: 'right', render: (r) => num(r.tamu_domestik) },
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

      <GlosariumCard keywords={['wisnus', 'wisman', 'tpk', 'rlmt', 'tamu', 'vhts']} />
    </div>
  );
}
