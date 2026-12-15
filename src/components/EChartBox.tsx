import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption, EChartsType } from 'echarts';

export interface EChartBoxHandle {
  exportPng: (filename?: string) => void;
}

interface EChartBoxProps {
  option: EChartsOption;
  height?: number | string;
  className?: string;
}

export const EChartBox = forwardRef<EChartBoxHandle, EChartBoxProps>(
  function EChartBox({ option, height = 340, className = '' }, ref) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const chartRef = useRef<EChartsType | null>(null);

    useImperativeHandle(ref, () => ({
      exportPng(filename = 'grafik-dinamika.png') {
        if (!chartRef.current) return;
        const dataUrl = chartRef.current.getDataURL({
          type: 'png',
          pixelRatio: 2,
          backgroundColor: '#ffffff',
        });
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
        a.click();
      },
    }));

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;

      const instance = echarts.init(el, undefined, { renderer: 'canvas' });
      chartRef.current = instance;

      let rafId = 0;
      const resizeObserver = new ResizeObserver(() => {
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          instance.resize();
        });
      });
      resizeObserver.observe(el);

      return () => {
        cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        instance.dispose();
        chartRef.current = null;
      };
    }, []);

    useEffect(() => {
      if (!chartRef.current) return;
      chartRef.current.setOption(option, { notMerge: true });
    }, [option]);

    return (
      <div
        ref={containerRef}
        className={`w-full ${className}`}
        style={{ height: typeof height === 'number' ? `${height}px` : height }}
      />
    );
  },
);
