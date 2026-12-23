import Papa from 'papaparse';
import { resolveSheetCsvUrl } from '../config/sheets';
import type { SheetDatasetResult, SheetKey } from '../types/data';

const cache = new Map<SheetKey, { timestamp: number; rows: Record<string, string>[] }>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 menit

/**
 * Mengonversi nilai angka dari Google Sheets ke number secara aman.
 * Menangani format Indonesia ("1.234,56" atau "6,45%") maupun internasional ("1,234.56" atau "6.45").
 */
export function parseNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value === null || value === undefined) return fallback;

  let str = String(value).trim();
  if (!str || str === '-' || str.toLowerCase() === 'n/a') return fallback;

  // Hapus simbol persen, spasi, dan awalan Rp
  str = str.replace(/^rp\.?\s*/i, '').replace(/%/g, '').replace(/\s+/g, '');

  const hasComma = str.includes(',');
  const hasDot = str.includes('.');

  if (hasComma && hasDot) {
    // Jika koma muncul setelah titik -> format Indonesia (1.234,56)
    if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      // Format internasional (1,234.56)
      str = str.replace(/,/g, '');
    }
  } else if (hasComma && !hasDot) {
    // Cek apakah koma pemisah ribuan (tepat 3 digit setelah koma) atau desimal
    const parts = str.split(',');
    if (parts.length === 2 && parts[1].length !== 3) {
      str = str.replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
  } else if (hasDot && !hasComma) {
    // Jika lebih dari satu titik, jelas pemisah ribuan (mis. 1.234.567)
    const dotCount = (str.match(/\./g) || []).length;
    if (dotCount > 1) {
      str = str.replace(/\./g, '');
    }
  }

  const parsed = Number(str);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function clearSheetsCache(): void {
  cache.clear();
}

export async function fetchSheetWithFallback<T>(
  key: SheetKey,
  mapper: (row: Record<string, string>) => T | null,
  fallbackData: T[],
  forceRefresh = false,
): Promise<SheetDatasetResult<T>> {
  const url = resolveSheetCsvUrl(key);
  // Jam WITA, apa pun zona waktu perangkat pengunjung (footer menampilkan "... WITA").
  const nowStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Makassar' });

  if (!url) {
    return {
      data: fallbackData,
      source: 'fallback',
      lastUpdated: nowStr,
    };
  }

  try {
    let rawRows: Record<string, string>[] | undefined;
    const cached = cache.get(key);

    if (!forceRefresh && cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      rawRows = cached.rows;
    } else {
      const fetchUrl = forceRefresh
        ? `${url}${url.includes('?') ? '&' : '?'}_ts=${Date.now()}`
        : url;

      const response = await fetch(fetchUrl, {
        method: 'GET',
        headers: { Accept: 'text/csv,text/plain,*/*' },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} saat mengambil tab "${key}"`);
      }

      const csvText = await response.text();
      // Pastikan respons bukan halaman login HTML Google (terjadi jika sheet masih Private)
      if (csvText.trim().toLowerCase().startsWith('<!doctype html') || csvText.includes('accounts.google.com')) {
        throw new Error(`Tab "${key}" masih privat. Pastikan akses Google Sheets diset "Anyone with the link" atau "Publish to web".`);
      }

      const parsed = Papa.parse<Record<string, string>>(csvText, {
        header: true,
        skipEmptyLines: 'greedy',
        transformHeader: (header) => header.trim().toLowerCase().replace(/\s+/g, '_'),
      });

      rawRows = parsed.data;
      cache.set(key, { timestamp: Date.now(), rows: rawRows });
    }

    const mapped = rawRows
      .map((row) => mapper(row))
      .filter((item): item is T => item !== null);

    if (mapped.length === 0) {
      throw new Error(`Tab "${key}" kosong atau nama kolom belum sesuai format template.`);
    }

    return {
      data: mapped,
      source: 'sheets',
      lastUpdated: nowStr,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memuat Google Sheets';
    return {
      data: fallbackData,
      source: 'fallback',
      lastUpdated: nowStr,
      error: message,
    };
  }
}

/**
 * Mengunduh array objek data sebagai file CSV (untuk tombol "Unduh CSV" di setiap kartu/tabel).
 */
export function downloadAsCsv<T extends object>(filename: string, rows: T[]): void {
  if (!rows.length) return;
  const csv = Papa.unparse(rows);
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
