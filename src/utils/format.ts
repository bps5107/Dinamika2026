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
