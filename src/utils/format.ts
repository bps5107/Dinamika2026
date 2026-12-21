export function formatInt(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(val);
}

export function formatDecimal(val: number, digits = 2): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(val);
}

export function formatRupiah(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val);
}

export function formatPercent(val: number, digits = 2): string {
  return `${formatDecimal(val, digits)}%`;
}

export function formatDelta(current: number, previous: number, unit = '', digits = 2): {
  text: string;
  direction: 'up' | 'down' | 'flat';
} {
  const diff = current - previous;
  if (Math.abs(diff) < 0.0001) {
    return { text: `0${unit}`, direction: 'flat' };
  }
  const sign = diff > 0 ? '+' : '';
  return {
    text: `${sign}${formatDecimal(diff, digits)}${unit}`,
    direction: diff > 0 ? 'up' : 'down',
  };
}

// Pertumbuhan YoY dalam persen, untuk besaran hitungan (mis. perjalanan wisnus). undefined bila tak sebanding.
export function formatGrowth(current: number | null | undefined, previous: number | null | undefined) {
  return current != null && previous ? formatDelta((current / previous - 1) * 100, 0, '%') : undefined;
}

// Baris tahun terpilih (atau tahun terakhir yang tersedia ≤ tahun itu) & baris sebelumnya.
// `sorted` harus urut naik menurut tahun.
export function atYear<T extends { tahun: number }>(sorted: T[], year: number) {
  const s = sorted.filter((r) => r.tahun <= year);
  return [s.at(-1), s.at(-2)] as const;
}

export function yearRange(sorted: { tahun: number }[]): string {
  if (!sorted.length) return '';
  const a = sorted[0].tahun;
  const b = sorted[sorted.length - 1].tahun;
  return a === b ? `${a}` : `${a}–${b}`;
}
