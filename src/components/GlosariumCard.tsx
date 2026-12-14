import { BookOpen } from 'lucide-react';
import glosariumRaw from '../data/glosarium.json';
import type { GlosariumItem } from '../types/data';

const GLOSARIUM = glosariumRaw as GlosariumItem[];

interface GlosariumCardProps {
  keywords: string[];
  extraItems?: GlosariumItem[];
}

export function GlosariumCard({ keywords, extraItems = [] }: GlosariumCardProps) {
  const matched = GLOSARIUM.filter((item) =>
    keywords.some((kw) => item.istilah.toLowerCase().includes(kw.toLowerCase())),
  );
  const allItems = [...matched, ...extraItems];

  if (!allItems.length) return null;

  return (
    <section className="rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50/70 to-white p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-2 text-bps-navy">
        <BookOpen className="h-4 w-4 text-bps-blue" />
        <h3 className="text-sm font-bold">Glosarium & Definisi Indikator Resmi BPS</h3>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {allItems.map((item, idx) => (
          <div key={idx} className="rounded-xl border border-slate-200/70 bg-white p-3">
            <p className="text-xs font-bold text-bps-blue">
              {item.istilah}
              {item.kepanjangan ? (
                <span className="font-medium text-slate-500"> — {item.kepanjangan}</span>
              ) : null}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.definisi}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
