import { useMemo, useRef, useState } from "react";
import type { EChartsOption } from "echarts";
import { Briefcase, UserCheck, UserMinus, Users } from "lucide-react";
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
  formatInt,
  formatPercent,
  yearRange,
} from "../utils/format";

interface Props {
  dataset: DinamikaDataset;
}

export function TenagaKerjaPage({ dataset }: Props) {
  const allRows = dataset.tenaga_kerja.data;

  const yearsDesc = useMemo(
    () =>
      Array.from(new Set(allRows.map((r) => r.tahun))).sort((a, b) => b - a),
    [allRows],
  );
  const [selectedYear, setSelectedYear] = useState<number>(
    yearsDesc[0] || 2025,
  );

  const mapRef = useRef<EChartBoxHandle | null>(null);
  const tptRef = useRef<EChartBoxHandle | null>(null);
  const usiaRef = useRef<EChartBoxHandle | null>(null);
  const akRef = useRef<EChartBoxHandle | null>(null);

  const karangasemSeries = useMemo(
    () =>
      allRows
        .filter((r) => r.kabkot.toLowerCase() === "karangasem")
        .sort((a, b) => a.tahun - b.tahun),
    [allRows],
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

  const [latest, prev] = atYear(karangasemSeries, selectedYear);
  const latestBali = latest ? baliSeriesMap.get(latest.tahun) : undefined;
  const activeKarangasem = latest;

  const mapData = useMemo(
    () =>
      activeKabkotRows
        .filter((r) => r.tpt !== null)
        .map((r) => ({
          name: r.kabkot,
          value: r.tpt as number,
          extra: `TPAK: ${r.tpak !== null ? formatPercent(r.tpak) : "-"}<br/>Angkatan Kerja: ${r.angkatan_kerja !== null ? formatInt(r.angkatan_kerja) : "-"} jiwa<br/>Pengangguran: ${r.banyaknya_pengangguran !== null ? formatInt(r.banyaknya_pengangguran) : "-"} jiwa`,
        })),
    [activeKabkotRows],
  );

  const tptOption = useMemo<EChartsOption>(
    () => ({
      tooltip: {
        trigger: "axis",
        valueFormatter: (v) => `${formatDecimal(Number(v))}%`,
      },
      legend: { top: 0, textStyle: { fontSize: 12, color: "#475569" } },
      grid: { left: 16, right: 16, top: 38, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: karangasemSeries.map((r) => String(r.tahun)),
      },
      yAxis: {
        type: "value",
        axisLabel: { formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      series: [
        {
          name: "TPT Karangasem",
          type: "line",
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 3, color: "#005baa" },
          itemStyle: { color: "#005baa" },
          areaStyle: { color: "rgba(0, 91, 170, 0.12)" },
          data: karangasemSeries.map((r) => r.tpt),
        },
        {
          name: "TPT Provinsi Bali",
          type: "line",
          smooth: true,
          symbolSize: 6,
          lineStyle: { width: 2.5, type: "dashed", color: "#f39200" },
          itemStyle: { color: "#f39200" },
          data: karangasemSeries.map(
            (r) => baliSeriesMap.get(r.tahun)?.tpt ?? null,
          ),
        },
      ],
    }),
    [karangasemSeries, baliSeriesMap],
  );

  const usiaOption = useMemo<EChartsOption>(
    () => ({
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        valueFormatter: (v) => `${formatInt(Number(v))} jiwa`,
      },
      legend: { top: 0, textStyle: { fontSize: 12, color: "#475569" } },
      grid: { left: 16, right: 16, top: 38, bottom: 24, containLabel: true },
      xAxis: {
        type: "category",
        data: karangasemSeries.map((r) => String(r.tahun)),
      },
      yAxis: {
        type: "value",
        axisLabel: { formatter: (v: number) => `${(v / 1000).toFixed(0)}rb` },
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      series: [
        {
          name: "Penduduk Usia Kerja",
          type: "bar",
          barMaxWidth: 20,
          itemStyle: { color: "#cbd5e1", borderRadius: [4, 4, 0, 0] },
          data: karangasemSeries.map((r) => r.penduduk_usia_kerja),
        },
        {
          name: "Angkatan Kerja",
          type: "bar",
          barMaxWidth: 20,
          itemStyle: { color: "#005baa", borderRadius: [4, 4, 0, 0] },
          data: karangasemSeries.map((r) => r.angkatan_kerja),
        },
      ],
    }),
    [karangasemSeries],
  );

  const akDonutOption = useMemo<EChartsOption>(() => {
    const tpakVal = activeKarangasem?.tpak ?? 0;
    const bakVal = activeKarangasem?.bak ?? Number((100 - tpakVal).toFixed(2));
    return {
      tooltip: {
        trigger: "item",
        formatter: "{b}: <b>{c}%</b>",
      },
      legend: {
        bottom: 0,
        textStyle: { fontSize: 12, color: "#475569" },
      },
      color: ["#005baa", "#f39200"],
      series: [
        {
          name: "Komposisi Penduduk Usia Kerja",
          type: "pie",
          radius: ["48%", "75%"],
          center: ["50%", "43%"],
          itemStyle: { borderRadius: 8, borderColor: "#fff", borderWidth: 3 },
          label: {
            show: true,
            formatter: "{d}%",
            fontWeight: 700,
            fontSize: 13,
          },
          data: [
            { name: "Angkatan Kerja (TPAK)", value: tpakVal },
            { name: "Bukan Angkatan Kerja (BAK)", value: bakVal },
          ],
        },
      ],
    };
  }, [activeKarangasem]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-800">
            Statistik Ketenagakerjaan
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Ketenagakerjaan, TPAK & Pengangguran Karangasem
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="naker-year"
            className="text-xs font-semibold text-slate-600"
          >
            Tahun Data:
          </label>
          <select
            id="naker-year"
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

      {latest && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="TPT Karangasem"
            year={latest.tahun}
            value={latest.tpt !== null ? formatPercent(latest.tpt) : "-"}
            sublabel={
              latestBali?.tpt !== null && latestBali?.tpt !== undefined
                ? `Provinsi Bali: ${formatPercent(latestBali.tpt)}`
                : "Tingkat Pengangguran Terbuka"
            }
            delta={
              prev && latest.tpt !== null && prev.tpt !== null
                ? {
                    ...formatDelta(latest.tpt, prev.tpt, " poin"),
                    positiveIsGood: false,
                  }
                : undefined
            }
            accent="blue"
            icon={<UserMinus className="h-5 w-5" />}
          />
          <KpiCard
            label="TPAK Karangasem"
            year={latest.tahun}
            value={latest.tpak !== null ? formatPercent(latest.tpak) : "-"}
            sublabel={
              latestBali?.tpak !== null && latestBali?.tpak !== undefined
                ? `Provinsi Bali: ${formatPercent(latestBali.tpak)}`
                : "Partisipasi Angkatan Kerja"
            }
            delta={
              prev && latest.tpak !== null && prev.tpak !== null
                ? {
                    ...formatDelta(latest.tpak, prev.tpak, " poin"),
                    positiveIsGood: true,
                  }
                : undefined
            }
            accent="green"
            icon={<Briefcase className="h-5 w-5" />}
          />
          <KpiCard
            label="Penduduk Usia Kerja"
            year={latest.tahun}
            value={
              latest.penduduk_usia_kerja !== null
                ? formatInt(latest.penduduk_usia_kerja)
                : "-"
            }
            sublabel={`Angkatan Kerja: ${latest.angkatan_kerja !== null ? formatInt(latest.angkatan_kerja) : "-"} jiwa`}
            accent="navy"
            icon={<Users className="h-5 w-5" />}
          />
          <KpiCard
            label="Banyaknya Pengangguran"
            year={latest.tahun}
            value={
              latest.banyaknya_pengangguran !== null
                ? formatInt(latest.banyaknya_pengangguran)
                : "-"
            }
            sublabel="Jiwa (Sakernas Agustus)"
            accent="orange"
            icon={<UserCheck className="h-5 w-5" />}
          />
        </div>
      )}

      {/* Peta TPT se-Bali + Series TPT */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          className="lg:col-span-6"
          title={`Peta Persentase Pengangguran (TPT) se-Bali (${selectedYear})`}
          subtitle="Perbandingan TPT antar Kabupaten/Kota di Provinsi Bali"
          onExportPng={() =>
            mapRef.current?.exportPng(`peta-tpt-bali-${selectedYear}`)
          }
          onExportCsv={() =>
            downloadAsCsv(
              `tenaga_kerja_bali_${selectedYear}.csv`,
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
            colorRange={["#e0f2fe", "#7dd3fc", "#38bdf8", "#0284c7", "#0c4a6e"]}
            height={360}
          />
        </ChartCard>

        <ChartCard
          className="lg:col-span-6"
          title={`Series Persentase Pengangguran (TPT) ${yearRange(karangasemSeries)}`}
          subtitle="Perkembangan TPT Kabupaten Karangasem dibandingkan Provinsi Bali (%)"
          onExportPng={() => tptRef.current?.exportPng("series-tpt-karangasem")}
          onExportCsv={() =>
            downloadAsCsv("tenaga_kerja_karangasem.csv", karangasemSeries)
          }
        >
          <EChartBox ref={tptRef} option={tptOption} height={360} />
        </ChartCard>
      </div>

      {/* Komposisi Angkatan Kerja + Penduduk Usia Kerja */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ChartCard
          className="lg:col-span-5"
          title={`Komposisi Angkatan Kerja vs Bukan AK (${activeKarangasem?.tahun ?? selectedYear})`}
          subtitle="Persentase TPAK & BAK terhadap penduduk usia kerja Karangasem"
          onExportPng={() =>
            akRef.current?.exportPng(`komposisi-tpak-${selectedYear}`)
          }
        >
          <EChartBox ref={akRef} option={akDonutOption} height={320} />
        </ChartCard>

        <ChartCard
          className="lg:col-span-7"
          title="Perkembangan Penduduk Usia Kerja & Angkatan Kerja"
          subtitle="Jumlah penduduk usia 15+ tahun dan angkatan kerja di Kabupaten Karangasem"
          onExportPng={() =>
            usiaRef.current?.exportPng("usia-kerja-karangasem")
          }
          onExportCsv={() =>
            downloadAsCsv("usia_kerja_karangasem.csv", karangasemSeries)
          }
        >
          <EChartBox ref={usiaRef} option={usiaOption} height={320} />
        </ChartCard>
      </div>

      {/* Tabel Perbandingan Ketenagakerjaan se-Bali */}
      <ChartCard
        title={`Perbandingan Indikator Ketenagakerjaan se-Bali (${selectedYear})`}
        onExportCsv={() =>
          downloadAsCsv(
            `tabel_naker_bali_${selectedYear}.csv`,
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
              key: "penduduk_usia_kerja",
              label: "Usia Kerja",
              align: "right",
              render: (r) =>
                r.penduduk_usia_kerja !== null
                  ? formatInt(r.penduduk_usia_kerja)
                  : "-",
            },
            {
              key: "angkatan_kerja",
              label: "Angkatan Kerja",
              align: "right",
              render: (r) =>
                r.angkatan_kerja !== null ? formatInt(r.angkatan_kerja) : "-",
            },
            {
              key: "tpak",
              label: "TPAK (%)",
              align: "right",
              render: (r) => (r.tpak !== null ? formatPercent(r.tpak) : "-"),
            },
            {
              key: "tpt",
              label: "TPT (%)",
              align: "right",
              render: (r) =>
                r.tpt !== null ? (
                  <span className="font-bold text-bps-blue">
                    {formatPercent(r.tpt)}
                  </span>
                ) : (
                  "-"
                ),
            },
            {
              key: "banyaknya_pengangguran",
              label: "Pengangguran",
              align: "right",
              render: (r) =>
                r.banyaknya_pengangguran !== null
                  ? formatInt(r.banyaknya_pengangguran)
                  : "-",
            },
          ]}
        />
      </ChartCard>

      <GlosariumCard
        keywords={[
          "usia kerja",
          "tpak",
          "tpt",
          "pengangguran",
          "ketenagakerjaan",
        ]}
      />
    </div>
  );
}
