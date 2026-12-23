import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';
import { EChartBox, type EChartBoxHandle } from './EChartBox';
import { formatDecimal } from '../utils/format';

export interface MapDatum {
  name: string;
  value: number;
  extra?: string;
}

interface ChoroplethMapProps {
  mapId: 'bali-kabkot' | 'karangasem-desa';
  geoUrl: string;
  data: MapDatum[];
  unit: string;
  valueDigits?: number;
  colorRange?: string[];
  height?: number;
  showLabels?: boolean;
  /** Skala simetris di sekitar 0 untuk palet divergen (nilai bisa negatif & positif). */
  centerZero?: boolean;
  chartRef?: React.RefObject<EChartBoxHandle | null>;
}

const loadedMaps = new Set<string>();

export function ChoroplethMap({
  mapId,
  geoUrl,
  data,
  unit,
  valueDigits = 2,
  colorRange = ['#e0f2fe', '#7dd3fc', '#0284c7', '#005baa', '#0a3663'],
  height = 380,
  showLabels = true,
  centerZero = false,
  chartRef,
}: ChoroplethMapProps) {
  const [ready, setReady] = useState(loadedMaps.has(mapId));
  const [error, setError] = useState<string | null>(null);
  const internalRef = useRef<EChartBoxHandle | null>(null);
  const activeRef = chartRef ?? internalRef;

  useEffect(() => {
    if (loadedMaps.has(mapId)) {
      setReady(true);
      return;
    }

    let cancelled = false;
    const baseUrl = import.meta.env.BASE_URL || '/';
    const resolvedUrl = `${baseUrl.replace(/\/$/, '')}/${geoUrl.replace(/^\//, '')}`;

    fetch(resolvedUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`Gagal memuat peta GeoJSON (${res.status})`);
        return res.json();
      })
      .then((geoJson) => {
        if (cancelled) return;
        echarts.registerMap(mapId, geoJson);
        loadedMaps.add(mapId);
        setReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Gagal memuat peta GeoJSON');
      });

    return () => {
      cancelled = true;
    };
  }, [mapId, geoUrl]);

  const { minVal, maxVal } = useMemo(() => {
    const vals = data.map((d) => d.value).filter((v) => Number.isFinite(v));
    if (!vals.length) return { minVal: 0, maxVal: 100 };
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    if (centerZero) {
      const m = Math.max(Math.abs(min), Math.abs(max)) || 1;
      return { minVal: -m, maxVal: m };
    }
    return {
      minVal: min === max ? 0 : min,
      maxVal: max === min ? max + 1 : max,
    };
  }, [data, centerZero]);

  const option = useMemo<EChartsOption>(() => {
    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(15, 23, 42, 0.94)',
        borderColor: '#334155',
        textStyle: { color: '#f8fafc', fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as { name: string; value?: number; data?: MapDatum };
          const val =
            typeof p.value === 'number' && Number.isFinite(p.value)
              ? `${formatDecimal(p.value, valueDigits)} ${unit}`.trim()
              : 'Belum ada data';
          const extraLine = p.data?.extra
            ? `<div style="margin-top:4px;color:#cbd5e1;font-size:11px;">${p.data.extra}</div>`
            : '';
          return `<div style="font-weight:700;margin-bottom:2px;">${p.name}</div><div>Nilai: <b>${val}</b></div>${extraLine}`;
        },
      },
      visualMap: {
        min: minVal,
        max: maxVal,
        left: 'left',
        bottom: 6,
        orient: 'horizontal',
        itemWidth: 12,
        itemHeight: 90,
        text: centerZero ? ['Positif (+)', 'Negatif (−)'] : ['Tinggi', 'Rendah'],
        textStyle: { fontSize: 11, color: '#475569' },
        inRange: { color: colorRange },
        calculable: false,
      },
      series: [
        {
          name: mapId,
          type: 'map',
          map: mapId,
          roam: true,
          // ponytail: default ECharts 0.75 (lintang ~41°) memampatkan peta; Bali ~8,4° LS → cos(8,4°) ≈ 0,99
          aspectScale: 0.99,
          zoom: mapId === 'karangasem-desa' ? 1.12 : 1.08,
          scaleLimit: { min: 0.85, max: 6 },
          label: {
            show: showLabels,
            fontSize: 10,
            fontWeight: 600,
            color: '#0f172a',
            textBorderColor: 'rgba(255,255,255,0.88)',
            textBorderWidth: 2,
          },
          emphasis: {
            label: {
              show: true,
              fontSize: 11,
              fontWeight: 700,
              color: '#ffffff',
              textBorderColor: '#0a3663',
              textBorderWidth: 2.5,
            },
            itemStyle: { areaColor: '#f39200', borderColor: '#ffffff', borderWidth: 1.4 },
          },
          itemStyle: {
            borderColor: '#ffffff',
            borderWidth: mapId === 'karangasem-desa' ? 0.7 : 1.2,
            areaColor: '#e2e8f0',
          },
          data,
        },
      ],
    };
  }, [mapId, data, minVal, maxVal, colorRange, unit, valueDigits, showLabels, centerZero]);

  if (error) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-dashed border-rose-200 bg-rose-50/70 p-6 text-sm text-rose-700"
        style={{ height }}
      >
        {error}
      </div>
    );
  }

  if (!ready) {
    return (
      <div
        className="flex items-center justify-center rounded-xl bg-slate-100/80 text-sm text-slate-500 animate-pulse"
        style={{ height }}
      >
        Memuat peta resmi BPS (GeoJSON)...
      </div>
    );
  }

  return (
    <div className="relative">
      <EChartBox ref={activeRef} option={option} height={height} />
      <p className="mt-1 text-[11px] text-slate-400">
        Peta batas wilayah resmi BPS ({mapId === 'karangasem-desa' ? '78 Desa/Kelurahan Karangasem' : '9 Kabupaten/Kota Provinsi Bali'}). Arahkan kursor/ketuk wilayah untuk detail, scroll/pinch untuk zoom.
      </p>
    </div>
  );
}
