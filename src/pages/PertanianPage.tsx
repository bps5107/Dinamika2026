import { useMemo, useRef, useState } from "react";
import type { EChartsOption } from "echarts";
import { Layers, PieChart, Sprout, Wheat } from "lucide-react";
import { ChartCard } from "../components/ChartCard";
import { ChoroplethMap } from "../components/ChoroplethMap";
import { EChartBox, type EChartBoxHandle } from "../components/EChartBox";
import { GlosariumCard } from "../components/GlosariumCard";
import { KpiCard } from "../components/KpiCard";
import { ResponsiveTable } from "../components/ResponsiveTable";
import { downloadAsCsv } from "../services/sheetsService";
import type { DinamikaDataset } from "../types/data";
import {
  formatDecimal,
  formatDelta,
  formatPercent,
  yearRange,
} from "../utils/format";

interface Props {
  dataset: DinamikaDataset;
}

type AgriMetric = "luas_panen_ha" | "produksi_padi_ton" | "produksi_beras_ton";

const METRIC_INFO: Record<
  AgriMetric,
  { label: string; unit: string; colors: string[]; barColor: string }
> = {
  luas_panen_ha: {
    label: "Luas Panen Padi",
    unit: "ha",
    colors: ["#ecfccb", "#bef264", "#84cc16", "#4d7c0f", "#365314"],
    barColor: "#68b92e",
  },
  produksi_padi_ton: {
    label: "Produksi Padi (GKG)",
    unit: "ton",
    colors: ["#fef3c7", "#fde68a", "#f59e0b", "#d97706", "#92400e"],
    barColor: "#f39200",
  },
  produksi_beras_ton: {
    label: "Produksi Beras",
    unit: "ton",
    colors: ["#e0f2fe", "#7dd3fc", "#0284c7", "#005baa", "#0a3663"],
    barColor: "#005baa",
  },
};

export function PertanianPage({ dataset }: Props) {
  const allRows = dataset.pertanian.data;

  const yearsDesc = useMemo(
    () =>
      Array.from(new Set(allRows.map((r) => r.tahun))).sort((a, b) => b - a),
    [allRows],
  );

  const [selectedYear, setSelectedYear] = useState<number>(
    yearsDesc[0] || 2025,
  );
  const [selectedMetric, setSelectedMetric] =
    useState<AgriMetric>("luas_panen_ha");

  const mapRef = useRef<EChartBoxHandle | null>(null);
  const rankRef = useRef<EChartBoxHandle | null>(null);
  const trenRef = useRef<EChartBoxHandle | null>(null);

  const activeKabkotRows = useMemo(
    () =>
      allRows.filter(
        (r) =>
          r.tahun === selectedYear &&
          !r.kabkot.toLowerCase().includes("provinsi bali"),
      ),
    [allRows, selectedYear],
  );

  const activeBaliTotal = useMemo(
    () =>
      allRows.find(
        (r) =>
          r.tahun === selectedYear &&
          r.kabkot.toLowerCase().includes("provinsi bali"),
      ),
    [allRows, selectedYear],
  );

  const karangasemSeries = useMemo(
    () =>
      allRows
        .filter((r) => r.kabkot.toLowerCase() === "karangasem")
        .sort((a, b) => a.tahun - b.tahun),
    [allRows],
  );

  const activeKarangasem =
    activeKabkotRows.find((r) => r.kabkot.toLowerCase() === "karangasem") ||
    karangasemSeries[karangasemSeries.length - 1];
  const prevKarangasem = karangasemSeries.find(
    (r) => r.tahun === selectedYear - 1,
  );

  const sharePadi =
    activeKarangasem && activeBaliTotal && activeBaliTotal.produksi_padi_ton > 0
      ? (activeKarangasem.produksi_padi_ton /
          activeBaliTotal.produksi_padi_ton) *
        100
      : 0;

  const mapData = useMemo(
    () =>
      activeKabkotRows.map((r) => ({
        name: r.kabkot,
        value: r[selectedMetric],
        extra: `Luas Panen: ${formatDecimal(r.luas_panen_ha)} ha<br/>Produksi Padi: ${formatDecimal(r.produksi_padi_ton)} ton<br/>Produksi Beras: ${formatDecimal(r.produksi_beras_ton)} ton`,
      })),
    [activeKabkotRows, selectedMetric],
  );

  const rankOption = useMemo<EChartsOption>(() => {
    const info = METRIC_INFO[selectedMetric];
    const sorted = [...activeKabkotRows].sort(
      (a, b) => a[selectedMetric] - b[selectedMetric],
    );
    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        valueFormatter: (v) => `${formatDecimal(Number(v), 2)} ${info.unit}`,
      },
      grid: { left: 12, right: 78, top: 16, bottom: 24, containLabel: true },
      xAxis: {
        type: "value",
        axisLabel: { formatter: (v: number) => `${(v / 1000).toFixed(0)}rb` },
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      yAxis: {
        type: "category",
        data: sorted.map((r) => r.kabkot),
      },
      series: [
        {
          name: info.label,
          type: "bar",
          barMaxWidth: 24,
          label: {
            show: true,
            position: "right",
            fontSize: 11,
            color: "#334155",
            formatter: (params: unknown) => {
              const p = params as { value: number };
              return formatDecimal(p.value, 0);
            },
          },
          data: sorted.map((r) => ({
            value: r[selectedMetric],
            itemStyle: {
              color:
                r.kabkot.toLowerCase() === "karangasem"
                  ? "#f39200"
                  : info.barColor,
              borderRadius: [0, 6, 6, 0],
            },
          })),
        },
      ],
    };
  }, [activeKabkotRows, selectedMetric]);

  const trenOption = useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: "axis" },
      legend: { top: 0, textStyle: { fontSize: 11, color: "#475569" } },
      grid: { left: 14, right: 14, top: 52, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: karangasemSeries.map((r) => String(r.tahun)),
      },
      yAxis: [
        {
          type: "value",
          name: "Ton",
          nameGap: 14,
          nameTextStyle: { fontSize: 11, color: "#64748b" },
          axisLabel: { formatter: (v: number) => `${(v / 1000).toFixed(0)}rb` },
          splitLine: { lineStyle: { color: "#f1f5f9" } },
        },
        {
          type: "value",
          name: "Luas (Ha)",
          nameGap: 14,
          nameTextStyle: { fontSize: 11, color: "#64748b" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Produksi Padi (Ton GKG)",
          type: "bar",
          barMaxWidth: 22,
          itemStyle: { color: "#68b92e", borderRadius: [5, 5, 0, 0] },
          data: karangasemSeries.map((r) => r.produksi_padi_ton),
        },
        {
          name: "Produksi Beras (Ton)",
          type: "bar",
          barMaxWidth: 22,
          itemStyle: { color: "#005baa", borderRadius: [5, 5, 0, 0] },
          data: karangasemSeries.map((r) => r.produksi_beras_ton),
        },
        {
          name: "Luas Panen (Ha)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 3, color: "#f39200" },
          itemStyle: { color: "#f39200" },
          data: karangasemSeries.map((r) => r.luas_panen_ha),
        },
      ],
    }),
    [karangasemSeries],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-lime-100 px-2.5 py-0.5 text-xs font-bold text-lime-800">
            Statistik Pertanian (KSA Padi)
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Luas Panen Padi, Produksi Padi & Beras se-Bali
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="pertanian-year"
            className="text-xs font-semibold text-slate-600"
          >
            Tahun:
          </label>
          <select
            id="pertanian-year"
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
      {activeKarangasem && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="Luas Panen Padi"
            year={activeKarangasem.tahun}
            value={`${formatDecimal(activeKarangasem.luas_panen_ha, 2)} ha`}
            sublabel="Kabupaten Karangasem"
            delta={
              prevKarangasem
                ? {
                    ...formatDelta(
                      activeKarangasem.luas_panen_ha,
                      prevKarangasem.luas_panen_ha,
                      " ha",
                      0,
                    ),
                    positiveIsGood: true,
                  }
                : undefined
            }
            accent="green"
            icon={<Layers className="h-5 w-5" />}
          />
          <KpiCard
            label="Produksi Padi GKG"
            year={activeKarangasem.tahun}
            value={`${formatDecimal(activeKarangasem.produksi_padi_ton, 0)} ton`}
            sublabel="Gabah Kering Giling"
            delta={
              prevKarangasem
                ? {
                    ...formatDelta(
                      activeKarangasem.produksi_padi_ton,
                      prevKarangasem.produksi_padi_ton,
                      " ton",
                      0,
                    ),
                    positiveIsGood: true,
                  }
                : undefined
            }
            accent="orange"
            icon={<Sprout className="h-5 w-5" />}
          />
          <KpiCard
            label="Produksi Beras"
            year={activeKarangasem.tahun}
            value={`${formatDecimal(activeKarangasem.produksi_beras_ton, 0)} ton`}
            sublabel="Konversi konsumsi penduduk"
            delta={
              prevKarangasem
                ? {
                    ...formatDelta(
                      activeKarangasem.produksi_beras_ton,
                      prevKarangasem.produksi_beras_ton,
                      " ton",
                      0,
                    ),
                    positiveIsGood: true,
                  }
                : undefined
            }
            accent="blue"
            icon={<Wheat className="h-5 w-5" />}
          />
          <KpiCard
            label="Kontribusi ke Bali"
            year={activeKarangasem.tahun}
            value={formatPercent(sharePadi)}
            sublabel={
              activeBaliTotal
                ? `Total Bali: ${formatDecimal(activeBaliTotal.produksi_padi_ton, 0)} ton`
                : "Porsi terhadap produksi padi Bali"
            }
            accent="navy"
            icon={<PieChart className="h-5 w-5" />}
          />
        </div>
      )}

      {/* Peta Bali + Peringkat Kab/Kota */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          className="lg:col-span-6"
          title={`Peta ${METRIC_INFO[selectedMetric].label} se-Bali (${selectedYear})`}
          subtitle="Peta resmi BPS Provinsi Bali — pilih indikator di sisi kanan"
          onExportPng={() =>
            mapRef.current?.exportPng(
              `peta-pertanian-${selectedMetric}-${selectedYear}`,
            )
          }
          onExportCsv={() =>
            downloadAsCsv(
              `pertanian_bali_${selectedYear}.csv`,
              activeKabkotRows,
            )
          }
          controls={
            <select
              value={selectedMetric}
              onChange={(e) => setSelectedMetric(e.target.value as AgriMetric)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
            >
              {(Object.keys(METRIC_INFO) as AgriMetric[]).map((m) => (
                <option key={m} value={m}>
                  {METRIC_INFO[m].label}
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
            unit={METRIC_INFO[selectedMetric].unit}
            valueDigits={2}
            colorRange={METRIC_INFO[selectedMetric].colors}
            height={360}
          />
        </ChartCard>

        <ChartCard
          className="lg:col-span-6"
          title={`Peringkat ${METRIC_INFO[selectedMetric].label} Kabupaten/Kota (${selectedYear})`}
          onExportPng={() =>
            rankRef.current?.exportPng(
              `peringkat-${selectedMetric}-${selectedYear}`,
            )
          }
          onExportCsv={() =>
            downloadAsCsv(
              `peringkat_pertanian_${selectedYear}.csv`,
              activeKabkotRows,
            )
          }
        >
          <EChartBox ref={rankRef} option={rankOption} height={360} />
        </ChartCard>
      </div>

      {/* Tren Karangasem */}
      <ChartCard
        title={`Tren Luas Panen, Produksi Padi & Produksi Beras Kabupaten Karangasem (${yearRange(karangasemSeries)})`}
        subtitle="Perkembangan luas panen (ha) serta produksi padi (ton GKG) dan beras (ton)"
        onExportPng={() =>
          trenRef.current?.exportPng("tren-padi-beras-karangasem")
        }
        onExportCsv={() =>
          downloadAsCsv("pertanian_karangasem_tren.csv", karangasemSeries)
        }
      >
        <EChartBox ref={trenRef} option={trenOption} height={340} />
      </ChartCard>

      {/* Tabel se-Bali */}
      <ChartCard
        title={`Tabel KSA Padi & Beras Menurut Kabupaten/Kota di Bali (${selectedYear})`}
        onExportCsv={() =>
          downloadAsCsv(
            `tabel_pertanian_bali_${selectedYear}.csv`,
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
              key: "luas_panen_ha",
              label: "Luas Panen (Ha)",
              align: "right",
              render: (r) => formatDecimal(r.luas_panen_ha, 2),
            },
            {
              key: "produksi_padi_ton",
              label: "Produksi Padi (Ton)",
              align: "right",
              render: (r) => (
                <span className="font-semibold text-bps-navy">
                  {formatDecimal(r.produksi_padi_ton, 2)}
                </span>
              ),
            },
            {
              key: "produksi_beras_ton",
              label: "Produksi Beras (Ton)",
              align: "right",
              render: (r) => formatDecimal(r.produksi_beras_ton, 2),
            },
          ]}
        />
      </ChartCard>

      <GlosariumCard
        keywords={["luas panen", "produksi"]}
        extraItems={[
          {
            istilah: "KSA Padi",
            kepanjangan: "Kerangka Sampel Area",
            definisi:
              "Metode pengamatan fase tumbuh padi berbasis citra satelit dan perangkat seluler yang digunakan BPS untuk menghitung luas panen secara objektif dan akurat.",
          },
          {
            istilah: "GKG",
            kepanjangan: "Gabah Kering Giling",
            definisi:
              "Standar kualitas gabah yang telah dikeringkan hingga kadar air sekitar 14% dan siap digiling menjadi beras.",
          },
        ]}
      />
    </div>
  );
}
