import { useState } from 'react';
import {
  Briefcase,
  Compass,
  ExternalLink,
  GraduationCap,
  HeartHandshake,
  Mail,
  Menu,
  Phone,
  RefreshCw,
  Sprout,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { PageId } from '../types/data';

export interface NavItem {
  id: PageId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'penduduk', label: 'Penduduk', shortLabel: 'Penduduk', icon: Users },
  { id: 'kemiskinan', label: 'Kemiskinan', shortLabel: 'Kemiskinan', icon: HeartHandshake },
  { id: 'ipm', label: 'IPM', shortLabel: 'IPM', icon: GraduationCap },
  { id: 'tenagakerja', label: 'Tenaga Kerja', shortLabel: 'Naker', icon: Briefcase },
  { id: 'pertanian', label: 'Pertanian', shortLabel: 'Pertanian', icon: Sprout },
  { id: 'ekonomi', label: 'Ekonomi', shortLabel: 'Ekonomi', icon: TrendingUp },
  { id: 'pariwisata', label: 'Pariwisata', shortLabel: 'Wisata', icon: Compass },
];

interface NavbarProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  onRefresh: () => void;
  loading: boolean;
}

export function Navbar({
  activePage,
  onSelectPage,
  onRefresh,
  loading,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const logoSrc = `${(import.meta.env.BASE_URL || '/').replace(/\/$/, '')}/img/logo.png`;

  const handleNavClick = (id: PageId) => {
    onSelectPage(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 shadow-xs">
      {/* Topbar Kontak Resmi BPS Karangasem */}
      <div className="bg-bps-navy text-sky-100">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-[11px] sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a
              href="https://wa.me/6285179975107"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
            >
              <Phone className="h-3 w-3 text-bps-green" />
              <span>+62 851 7997 5107</span>
            </a>
            <a
              href="mailto:bps5107@bps.go.id"
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
            >
              <Mail className="h-3 w-3 text-bps-orange" />
              <span>bps5107@bps.go.id</span>
            </a>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline text-sky-200/90">
              Badan Pusat Statistik Kabupaten Karangasem (5107)
            </span>
            <a
              href="https://karangasemkab.bps.go.id"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-white hover:text-bps-orange transition-colors"
            >
              <span>Portal BPS Karangasem</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Official DINAMIKA Brand Logo */}
          <button
            type="button"
            onClick={() => handleNavClick('beranda')}
            aria-label="Beranda DINAMIKA"
            className="flex items-center gap-2.5 text-left cursor-pointer group shrink-0"
          >
            <img
              src={logoSrc}
              alt="DINAMIKA - BPS Kabupaten Karangasem"
              className="h-8 sm:h-9 w-auto object-contain transition-transform group-hover:scale-[1.02]"
            />
            <div className="hidden xl:block border-l border-slate-200 pl-2.5">
              <p className="text-[11px] font-semibold text-slate-600 leading-tight">
                Dashboard Indikator Strategis
              </p>
              <p className="text-[10px] text-slate-400 leading-tight">
                Kabupaten Karangasem
              </p>
            </div>
          </button>

          {/* Desktop Navigation Pills */}
          <nav
            className="hidden lg:flex items-center gap-1 rounded-xl bg-slate-100/90 p-1"
            aria-label="Menu Indikator"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 xl:px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-bps-blue text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white hover:text-bps-navy'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              title="Muat ulang data terbaru"
              aria-label="Muat ulang data terbaru"
              className="inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 sm:px-2.5 text-xs font-semibold text-slate-600 hover:border-bps-blue hover:text-bps-blue disabled:opacity-50 transition-colors cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-bps-blue' : ''}`} />
              <span className="hidden sm:inline">{loading ? 'Memuat...' : 'Muat Ulang'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Buka menu navigasi"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden cursor-pointer"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Tablet/Mobile Quick Horizontal Tabs */}
        <div className="border-t border-slate-100 px-3 py-2 lg:hidden">
          <div className="custom-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-bps-blue text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Navigasi Cepat
            </p>
            <div className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-left cursor-pointer ${
                      isActive
                        ? 'bg-bps-blue text-white'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
