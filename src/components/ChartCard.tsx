import type { ReactNode } from 'react';
import { Download, ImageDown } from 'lucide-react';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  controls?: ReactNode;
  onExportPng?: () => void;
  onExportCsv?: () => void;
  children: ReactNode;
  className?: string;
}

export function ChartCard({
  title,
  subtitle,
  controls,
  onExportPng,
  onExportCsv,
  children,
  className = '',
}: ChartCardProps) {
  return (
    <section
      className={`flex flex-col min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs transition-shadow hover:shadow-md ${className}`}
    >
      <div className="mb-4 flex shrink-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-slate-900 leading-snug">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs sm:text-sm text-slate-500">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {controls}
          {onExportPng && (
            <button
              type="button"
              onClick={onExportPng}
              title="Unduh grafik sebagai PNG"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-bps-blue transition-colors cursor-pointer"
            >
              <ImageDown className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">PNG</span>
            </button>
          )}
          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              title="Unduh data sebagai CSV"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-bps-blue transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">CSV</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-1 min-h-0 flex-col">{children}</div>
    </section>
  );
}
