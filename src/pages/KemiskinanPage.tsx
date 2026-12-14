import { useMemo, useRef, useState } from "react";
import type { EChartsOption } from "echarts";
import {
  Activity,
  HeartHandshake,
  Scale,
  TrendingDown,
  Wallet,
} from "lucide-react";
import { ChartCard } from "../components/ChartCard";
import { ChoroplethMap } from "../components/ChoroplethMap";
import { EChartBox, type EChartBoxHandle } from "../components/EChartBox";
import { GlosariumCard } from "../components/GlosariumCard";
import { KpiCard } from "../components/KpiCard";
import { ResponsiveTable } from "../components/ResponsiveTable";
import { downloadAsCsv } from "../services/sheetsService";
import type { DinamikaDataset } from "../types/data";
import {
  atYear,
  formatDecimal,
  formatDelta,
  formatPercent,
  formatRupiah,
} from "../utils/format";

interface Props {
  dataset: DinamikaDataset;
}

export function KemiskinanPage({ dataset }: Props) {
  const allRows = dataset.kemiskinan.data;

  const allYears = useMemo(
    () =>
      Array.from(new Set(allRows.map((r) => r.tahun))).sort((a, b) => a - b),
    [allRows],
  );
  const yearsDesc = useMemo(() => [...allYears].reverse(), [allYears]);

  const [selectedYear, setSelectedYear] = useState<number>(
    yearsDesc[0] || 2025,
  );
  const [startYear, setStartYear] = useState<number>(
    allYears.includes(2013) ? 2013 : allYears[0] || 2003,
  );
  const [showBaliComparison, setShowBaliComparison] = useState(true);

  const mapRef = useRef<EChartBoxHandle | null>(null);
  const trenRef = useRef<EChartBoxHandle | null>(null);
  const gkRef = useRef<EChartBoxHandle | null>(null);
  const p1p2Ref = useRef<EChartBoxHandle | null>(null);
  const giniRef = useRef<EChartBoxHandle | null>(null);

  const karangasemSeries = useMemo(
    () =>
      allRows
        .filter(
          (r) =>
            r.kabkot.toLowerCase() === "karangasem" && r.tahun >= startYear,
        )
        .sort((a, b) => a.tahun - b.tahun),
    [allRows, startYear],
  );

  const baliSeriesMap = useMemo(() => {
    const m = new Map<number, (typeof allRows)[number]>();
    for (const r of allRows) {
      if (r.kabkot.toLowerCase().includes("provinsi bali")) {
        m.set(r.tahun, r);
      }
    }
    return m;
  }, [allRows]);

  const activeKabkotRows = useMemo(
    () =>
      allRows.filter(
        (r) =>
          r.tahun === selectedYear &&
          !r.kabkot.toLowerCase().includes("provinsi bali"),
      ),
    [allRows, selectedYear],
  );

  const allKarangasem = useMemo(
    () =>
      allRows
        .filter((r) => r.kabkot.toLowerCase() === "karangasem")
        .sort((a, b) => a.tahun - b.tahun),
    [allRows],
  );

  // KPI mengikuti tahun terpilih; Gini memakai tahun terakhir yang tersedia (≤ tahun terpilih).
  const [latest, prev] = atYear(allKarangasem, selectedYear);
  const latestBali = latest ? baliSeriesMap.get(latest.tahun) : undefined;
  const latestGiniRow = [...allKarangasem]
    .reverse()
    .find((r) => r.rasio_gini !== null && r.tahun <= selectedYear);

  const mapData = useMemo(
    () =>
      activeKabkotRows.map((r) => ({
        name: r.kabkot,
        value: r.persen_miskin,
        extra: `Jumlah Miskin: ${formatDecimal(r.jumlah_miskin_ribu)} ribu jiwa<br/>Garis Kemiskinan: ${r.garis_kemiskinan > 0 ? formatRupiah(r.garis_kemiskinan) : "-"}/bln`,
      })),
    [activeKabkotRows],
  );

  const trenOption = useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: "axis" },
      legend: { top: 0, textStyle: { fontSize: 11, color: "#475569" } },
      grid: { left: 12, right: 12, top: 58, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: karangasemSeries.map((r) => String(r.tahun)),
      },
      yAxis: [
        {
          type: "value",
          name: "Persen (%)",
          nameGap: 14,
          nameTextStyle: { fontSize: 11, color: "#64748b" },
          splitLine: { lineStyle: { color: "#f1f5f9" } },
        },
        {
          type: "value",
          name: "Ribu Jiwa",
          nameGap: 14,
          nameTextStyle: { fontSize: 11, color: "#64748b" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Jumlah Miskin (Ribu)",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 24,
          itemStyle: {
            color: "rgba(0, 91, 170, 0.2)",
            borderRadius: [5, 5, 0, 0],
          },
          data: karangasemSeries.map((r) => r.jumlah_miskin_ribu),
        },
        {
          name: "Karangasem (%)",
          type: "line",
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 3, color: "#005baa" },
          itemStyle: { color: "#005baa" },
          data: karangasemSeries.map((r) => r.persen_miskin),
        },
        ...(showBaliComparison
          ? [
              {
                name: "Provinsi Bali (%)",
                type: "line" as const,
                smooth: true,
                symbolSize: 6,
                lineStyle: {
                  width: 2.5,
                  type: "dashed" as const,
                  color: "#f39200",
                },
                itemStyle: { color: "#f39200" },
                data: karangasemSeries.map(
                  (r) => baliSeriesMap.get(r.tahun)?.persen_miskin ?? null,
                ),
              },
            ]
          : []),
      ],
    }),
    [karangasemSeries, baliSeriesMap, showBaliComparison],
  );

  const gkOption = useMemo<EChartsOption>(() => {
    const validGk = karangasemSeries.filter((r) => r.garis_kemiskinan > 0);
    return {
      tooltip: {
        trigger: "axis",
        valueFormatter: (v) => `${formatRupiah(Number(v))} / kapita / bln`,
      },
      grid: { left: 14, right: 14, top: 24, bottom: 24, containLabel: true },
      xAxis: { type: "category", data: validGk.map((r) => String(r.tahun)) },
      yAxis: {
        type: "value",
        axisLabel: { formatter: (v: number) => `${(v / 1000).toFixed(0)}rb` },
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      series: [
        {
          name: "Garis Kemiskinan",
          type: "bar",
          barMaxWidth: 28,
          itemStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: "#fb923c" },
                { offset: 1, color: "#c2410c" },
              ],
            },
            borderRadius: [5, 5, 0, 0],
          },
          data: validGk.map((r) => r.garis_kemiskinan),
        },
      ],
    };
  }, [karangasemSeries]);

  const p1p2Option = useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: "axis" },
      legend: { top: 0, textStyle: { fontSize: 11, color: "#475569" } },
      grid: { left: 14, right: 14, top: 38, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: karangasemSeries.map((r) => String(r.tahun)),
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      series: [
        {
          name: "Indeks Kedalaman (P1)",
          type: "line",
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 3, color: "#005baa" },
          itemStyle: { color: "#005baa" },
          data: karangasemSeries.map((r) => r.indeks_kedalaman_p1),
        },
        {
          name: "Indeks Keparahan (P2)",
          type: "line",
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 3, color: "#ea580c" },
          itemStyle: { color: "#ea580c" },
          data: karangasemSeries.map((r) => r.indeks_keparahan_p2),
        },
      ],
    }),
    [karangasemSeries],
  );

  const giniOption = useMemo<EChartsOption>(() => {
    const giniRows = karangasemSeries.filter((r) => r.rasio_gini !== null);
    return {
      tooltip: {
        trigger: "axis",
        valueFormatter: (v) => formatDecimal(Number(v), 3),
      },
      legend: { top: 0, textStyle: { fontSize: 11, color: "#475569" } },
      grid: { left: 14, right: 14, top: 38, bottom: 24, containLabel: true },
      xAxis: { type: "category", data: giniRows.map((r) => String(r.tahun)) },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      series: [
        {
          name: "Rasio Gini Karangasem",
          type: "line",
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 3, color: "#0a3663" },
          itemStyle: { color: "#0a3663" },
          areaStyle: { color: "rgba(10, 54, 99, 0.1)" },
          data: giniRows.map((r) => r.rasio_gini),
        },
        {
          name: "Rasio Gini Provinsi Bali",
          type: "line",
          smooth: true,
          symbolSize: 6,
          lineStyle: { width: 2.5, type: "dashed", color: "#f39200" },
          itemStyle: { color: "#f39200" },
          data: giniRows.map(
            (r) => baliSeriesMap.get(r.tahun)?.rasio_gini ?? null,
          ),
        },
      ],
    };
  }, [karangasemSeries, baliSeriesMap]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
            Statistik Kemiskinan & Ketimpangan
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Profil Kemiskinan, P1/P2 & Rasio Gini Karangasem
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="kemiskinan-start"
            className="text-xs font-semibold text-slate-600"
          >
            Mulai Tahun:
          </label>
          <select
            id="kemiskinan-start"
            value={startYear}
            onChange={(e) => setStartYear(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-bps-blue focus:outline-none"
          >
            {allYears.slice(0, -1).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <label
            htmlFor="kemiskinan-map-year"
            className="text-xs font-semibold text-slate-600 ml-1"
          >
            Tahun Data:
          </label>
          <select
            id="kemiskinan-map-year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-bps-blue focus:outline-none"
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <KpiCard
            label="Persentase Miskin"
            year={latest.tahun}
            value={formatPercent(latest.persen_miskin)}
            sublabel={
              latestBali
                ? `Bali: ${formatPercent(latestBali.persen_miskin)}`
                : "Karangasem"
            }
            delta={
              prev
                ? {
                    ...formatDelta(
                      latest.persen_miskin,
                      prev.persen_miskin,
                      " poin",
                    ),
                    positiveIsGood: false,
                  }
                : undefined
            }
            accent="orange"
            icon={<TrendingDown className="h-5 w-5" />}
          />
          <KpiCard
            label="Jumlah Penduduk Miskin"
            year={latest.tahun}
            value={`${formatDecimal(latest.jumlah_miskin_ribu)} rb`}
            sublabel="Ribu jiwa"
            delta={
              prev
                ? {
                    ...formatDelta(
                      latest.jumlah_miskin_ribu,
                      prev.jumlah_miskin_ribu,
                      " rb",
                    ),
                    positiveIsGood: false,
                  }
                : undefined
            }
            accent="blue"
            icon={<HeartHandshake className="h-5 w-5" />}
          />
          <KpiCard
            label="Garis Kemiskinan"
            year={latest.tahun}
            value={formatRupiah(latest.garis_kemiskinan)}
            sublabel="Rp / kapita / bulan"
            accent="green"
            icon={<Wallet className="h-5 w-5" />}
          />
          <KpiCard
            label="Indeks P1 / P2"
            year={latest.tahun}
            value={`${formatDecimal(latest.indeks_kedalaman_p1)} / ${formatDecimal(latest.indeks_keparahan_p2)}`}
            sublabel="Kedalaman (P1) & Keparahan (P2)"
            accent="navy"
            icon={<Activity className="h-5 w-5" />}
          />
          <KpiCard
            label="Rasio Gini"
            year={latestGiniRow?.tahun}
            value={
              latestGiniRow?.rasio_gini !== null &&
              latestGiniRow?.rasio_gini !== undefined
                ? formatDecimal(latestGiniRow.rasio_gini, 3)
                : "-"
            }
            sublabel="Ketimpangan pengeluaran"
            accent="blue"
            icon={<Scale className="h-5 w-5" />}
          />
        </div>
      )}

      {/* Peta Bali + Tren Kemiskinan */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          className="lg:col-span-6"
          title={`Peta Persentase Penduduk Miskin se-Bali (${selectedYear})`}
          subtitle="Peta resmi BPS Provinsi Bali — warna lebih gelap menandakan persentase lebih tinggi"
          onExportPng={() =>
            mapRef.current?.exportPng(`peta-kemiskinan-bali-${selectedYear}`)
          }
          onExportCsv={() =>
            downloadAsCsv(
              `kemiskinan_bali_${selectedYear}.csv`,
              activeKabkotRows,
            )
          }
        >
          <ChoroplethMap
            chartRef={mapRef}
            mapId="bali-kabkot"
            geoUrl="geo/bali-kabkot.geojson"
            data={mapData}
            unit="%"
            colorRange={["#fef3c7", "#fcd34d", "#f59e0b", "#ea580c", "#9a3412"]}
            height={360}
          />
        </ChartCard>

        <ChartCard
          className="lg:col-span-6"
          title="Tren Persentase & Jumlah Penduduk Miskin"
          subtitle="Perkembangan kemiskinan Kabupaten Karangasem vs Provinsi Bali"
          onExportPng={() =>
            trenRef.current?.exportPng("tren-kemiskinan-karangasem")
          }
          onExportCsv={() =>
            downloadAsCsv("kemiskinan_karangasem.csv", karangasemSeries)
          }
          controls={
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showBaliComparison}
                onChange={(e) => setShowBaliComparison(e.target.checked)}
                className="accent-bps-blue"
              />
              Bandingkan Bali
            </label>
          }
        >
          <EChartBox ref={trenRef} option={trenOption} height={360} />
        </ChartCard>
      </div>

      {/* P1 & P2 + Rasio Gini */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Indeks Kedalaman (P1) & Keparahan Kemiskinan (P2)"
          subtitle="Semakin mendekati nol, rata-rata pengeluaran penduduk miskin makin mendekati garis kemiskinan"
          onExportPng={() =>
            p1p2Ref.current?.exportPng("indeks-p1-p2-karangasem")
          }
          onExportCsv={() =>
            downloadAsCsv("p1_p2_karangasem.csv", karangasemSeries)
          }
        >
          <EChartBox ref={p1p2Ref} option={p1p2Option} height={310} />
        </ChartCard>

        <ChartCard
          title="Perkembangan Rasio Gini Karangasem vs Provinsi Bali"
          subtitle="Ukuran ketimpangan distribusi pengeluaran (skala 0 = pemerataan sempurna, 1 = ketimpangan penuh)"
          onExportPng={() =>
            giniRef.current?.exportPng("rasio-gini-karangasem")
          }
          onExportCsv={() =>
            downloadAsCsv("rasio_gini_karangasem.csv", karangasemSeries)
          }
        >
          <EChartBox ref={giniRef} option={giniOption} height={310} />
        </ChartCard>
      </div>

      {/* Garis Kemiskinan + Tabel Bali */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          className="lg:col-span-5"
          title="Perkembangan Garis Kemiskinan"
          subtitle="Rupiah per kapita per bulan (Kabupaten Karangasem)"
          onExportPng={() =>
            gkRef.current?.exportPng("garis-kemiskinan-karangasem")
          }
          onExportCsv={() =>
            downloadAsCsv("garis_kemiskinan.csv", karangasemSeries)
          }
        >
          <EChartBox ref={gkRef} option={gkOption} height={330} />
        </ChartCard>

        <ChartCard
          className="lg:col-span-7"
          title={`Perbandingan Kemiskinan Kabupaten/Kota se-Bali (${selectedYear})`}
          onExportCsv={() =>
            downloadAsCsv(
              `tabel_kemiskinan_bali_${selectedYear}.csv`,
              activeKabkotRows,
            )
          }
        >
          <ResponsiveTable
            rows={activeKabkotRows}
            searchableKeys={["kabkot"]}
            searchPlaceholder="Cari Kabupaten/Kota..."
            highlightRow={(r) => r.kabkot.toLowerCase().includes("karangasem")}
            columns={[
              { key: "kabkot", label: "Kabupaten / Kota" },
              {
                key: "persen_miskin",
                label: "Persen (%)",
                align: "right",
                render: (r) => formatPercent(r.persen_miskin),
              },
              {
                key: "jumlah_miskin_ribu",
                label: "Jumlah (Ribu)",
                align: "right",
                render: (r) => formatDecimal(r.jumlah_miskin_ribu),
              },
              {
                key: "garis_kemiskinan",
                label: "Garis Kemiskinan",
                align: "right",
                render: (r) =>
                  r.garis_kemiskinan > 0
                    ? formatRupiah(r.garis_kemiskinan)
                    : "-",
              },
              {
                key: "rasio_gini",
                label: "Gini",
                align: "right",
                render: (r) =>
                  r.rasio_gini !== null ? formatDecimal(r.rasio_gini, 3) : "-",
              },
            ]}
          />
        </ChartCard>
      </div>

      <GlosariumCard keywords={["miskin", "gini"]} />
    </div>
  );
}
