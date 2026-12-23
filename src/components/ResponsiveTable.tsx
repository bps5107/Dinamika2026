import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';

export interface TableColumn<T> {
  key: keyof T;
  label: string;
  align?: 'left' | 'right' | 'center';
  render?: (row: T) => React.ReactNode;
}

interface ResponsiveTableProps<T extends object> {
  rows: T[];
  columns: TableColumn<T>[];
  searchPlaceholder?: string;
  searchableKeys?: (keyof T)[];
  highlightRow?: (row: T) => boolean;
  maxHeight?: number;
  fillHeight?: boolean;
}

export function ResponsiveTable<T extends object>({
  rows,
  columns,
  searchPlaceholder = 'Cari data...',
  searchableKeys,
  highlightRow,
  maxHeight = 360,
  fillHeight = false,
}: ResponsiveTableProps<T>) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<keyof T | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = rows;

    if (q && searchableKeys && searchableKeys.length > 0) {
      list = rows.filter((row) =>
        searchableKeys.some((k) => String(row[k] ?? '').toLowerCase().includes(q)),
      );
    }

    if (sortKey) {
      list = [...list].sort((a, b) => {
        const va = a[sortKey];
        const vb = b[sortKey];
        if (typeof va === 'number' && typeof vb === 'number') {
          return sortDir === 'asc' ? va - vb : vb - va;
        }
        return sortDir === 'asc'
          ? String(va ?? '').localeCompare(String(vb ?? ''), 'id')
          : String(vb ?? '').localeCompare(String(va ?? ''), 'id');
      });
    }

    return list;
  }, [rows, query, searchableKeys, sortKey, sortDir]);

  const toggleSort = (key: keyof T) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  return (
    <div className={fillHeight ? 'flex flex-1 min-h-0 flex-col gap-3' : 'space-y-3'}>
      {searchableKeys && searchableKeys.length > 0 && (
        <div className="relative max-w-xs shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:border-bps-blue focus:bg-white focus:outline-none"
          />
        </div>
      )}

      <div
        className={`custom-scrollbar overflow-auto rounded-xl border border-slate-200 ${
          fillHeight ? 'flex-1 min-h-0 max-lg:max-h-[400px]' : ''
        }`}
        style={fillHeight ? undefined : { maxHeight }}
      >
        <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
          <thead className="sticky top-0 z-10 bg-slate-100/95 backdrop-blur-xs">
            <tr>
              {columns.map((col) => (
                <th
                  key={String(col.key)}
                  scope="col"
                  aria-sort={sortKey === col.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined}
                  className={`whitespace-nowrap px-3.5 py-2.5 font-semibold text-slate-700 ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-left'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSort(col.key)}
                    className={`inline-flex items-center gap-1 hover:text-bps-blue cursor-pointer ${
                      col.align === 'right' ? 'flex-row-reverse' : ''
                    }`}
                  >
                    <span className={sortKey === col.key ? 'text-bps-blue' : undefined}>{col.label}</span>
                    {sortKey !== col.key ? (
                      <ArrowUpDown className="h-3 w-3 text-slate-400" />
                    ) : sortDir === 'asc' ? (
                      <ArrowUp className="h-3 w-3 text-bps-blue" />
                    ) : (
                      <ArrowDown className="h-3 w-3 text-bps-blue" />
                    )}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {filteredAndSorted.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-slate-400">
                  Tidak ada baris data yang cocok.
                </td>
              </tr>
            ) : (
              filteredAndSorted.map((row, idx) => {
                const isHighlighted = highlightRow?.(row) ?? false;
                return (
                  <tr
                    key={idx}
                    className={
                      isHighlighted
                        ? 'bg-sky-50/90 font-semibold text-bps-navy'
                        : 'hover:bg-slate-50/80 transition-colors'
                    }
                  >
                    {columns.map((col) => (
                      <td
                        key={String(col.key)}
                        className={`whitespace-nowrap px-3.5 py-2.5 ${
                          col.align === 'right'
                            ? 'text-right tabular-nums'
                            : col.align === 'center'
                              ? 'text-center'
                              : 'text-left'
                        }`}
                      >
                        {col.render ? col.render(row) : String(row[col.key] ?? '-')}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
