import type { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';

export interface Delta {
  text: string;
  direction: 'up' | 'down' | 'flat';
  positiveIsGood?: boolean;
}

export function DeltaBadge({ delta }: { delta: Delta }) {
  let tone = 'bg-slate-100 text-slate-600';
  if (delta.direction !== 'flat') {
    const good = delta.positiveIsGood ?? true;
    const isGood = (delta.direction === 'up' && good) || (delta.direction === 'down' && !good);
    tone = isGood ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700';
  }
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold ${tone}`}>
      {delta.direction === 'up' && <ArrowUpRight className="h-3.5 w-3.5" />}
      {delta.direction === 'down' && <ArrowDownRight className="h-3.5 w-3.5" />}
      {delta.direction === 'flat' && <Minus className="h-3 w-3" />}
      {delta.text}
    </span>
  );
}

interface KpiCardProps {
  label: string;
  value: string;
  year?: number;
  sublabel?: string;
  delta?: Delta;
  accent?: 'blue' | 'green' | 'orange' | 'navy';
  icon?: ReactNode;
}

const ACCENT_MAP = {
  blue: 'from-bps-blue/10 to-sky-50 text-bps-blue ring-bps-blue/15',
  green: 'from-emerald-50 to-lime-50 text-emerald-700 ring-emerald-200',
  orange: 'from-amber-50 to-orange-50 text-amber-700 ring-amber-200',
  navy: 'from-slate-100 to-blue-50 text-bps-navy ring-slate-200',
};

export function KpiCard({
  label,
  value,
  year,
  sublabel,
  delta,
  accent = 'blue',
  icon,
}: KpiCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition-all hover:border-slate-300 hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-1.5">
            <p className="min-w-0 text-xs font-semibold uppercase leading-snug tracking-wide text-slate-500">
              {label}
            </p>
            {year && (
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                {year}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-2xl sm:text-[26px] font-extrabold tracking-tight text-slate-900">
            {value}
          </p>
        </div>
        {icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ring-1 ${ACCENT_MAP[accent]}`}
          >
            {icon}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        {sublabel && <span className="text-slate-500">{sublabel}</span>}
        {delta && <DeltaBadge delta={delta} />}
      </div>
    </div>
  );
}
