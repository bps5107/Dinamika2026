import { useCallback, useEffect, useState } from 'react';
import { Database } from 'lucide-react';
import { Footer } from './components/Footer';
import { NAV_ITEMS, Navbar } from './components/Navbar';
import { BerandaPage } from './pages/BerandaPage';
import { EkonomiPage } from './pages/EkonomiPage';
import { IpmPage } from './pages/IpmPage';
import { KemiskinanPage } from './pages/KemiskinanPage';
import { PariwisataPage } from './pages/PariwisataPage';
import { PendudukPage } from './pages/PendudukPage';
import { PertanianPage } from './pages/PertanianPage';
import { TenagaKerjaPage } from './pages/TenagaKerjaPage';
import { loadAllDinamikaData } from './services/dinamikaLoader';
import { clearSheetsCache } from './services/sheetsService';
import type { DinamikaDataset, PageId } from './types/data';

const VALID_PAGES = new Set<PageId>(['beranda', ...NAV_ITEMS.map((item) => item.id)]);

function readPageFromHash(): PageId {
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase() as PageId;
  return VALID_PAGES.has(hash) ? hash : 'beranda';
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>(() => readPageFromHash());
  const [dataset, setDataset] = useState<DinamikaDataset | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const loadData = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    if (forceRefresh) {
      clearSheetsCache();
    }
    try {
      const result = await loadAllDinamikaData(forceRefresh);
      setDataset(result);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  useEffect(() => {
    const onHashChange = () => setActivePage(readPageFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleSelectPage = (page: PageId) => {
    setActivePage(page);
    if (window.location.hash !== `#${page}`) {
      window.history.pushState(null, '', `#${page}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-slate-50 text-slate-900">
      <Navbar
        activePage={activePage}
        onSelectPage={handleSelectPage}
        onRefresh={() => loadData(true)}
        loading={loading}
      />

      {/* Main Dashboard Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {!dataset ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-24 text-center">
            <Database className="h-10 w-10 text-bps-blue animate-bounce" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              Menyiapkan data indikator strategis DINAMIKA...
            </p>
          </div>
        ) : (
          <>
            {activePage === 'beranda' && <BerandaPage dataset={dataset} onSelectPage={handleSelectPage} />}
            {activePage === 'penduduk' && <PendudukPage dataset={dataset} />}
            {activePage === 'kemiskinan' && <KemiskinanPage dataset={dataset} />}
            {activePage === 'ipm' && <IpmPage dataset={dataset} />}
            {activePage === 'tenagakerja' && <TenagaKerjaPage dataset={dataset} />}
            {activePage === 'pertanian' && <PertanianPage dataset={dataset} />}
            {activePage === 'ekonomi' && <EkonomiPage dataset={dataset} />}
            {activePage === 'pariwisata' && <PariwisataPage dataset={dataset} />}
          </>
        )}
      </main>

      <Footer
        updatedAt={dataset ? Object.values(dataset)[0]?.lastUpdated : undefined}
        fallback={dataset ? Object.values(dataset).some((d) => d.source === 'fallback') : false}
        loading={loading}
      />
    </div>
  );
}
