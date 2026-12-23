import { Clock, ExternalLink, MapPin, MessageCircle, RefreshCw, TriangleAlert } from "lucide-react";

interface FooterProps {
  /** Jam pemuatan data terakhir (WITA), dari SheetDatasetResult.lastUpdated. */
  updatedAt?: string;
  /** true bila ada tab yang memakai data cadangan lokal. */
  fallback?: boolean;
  loading?: boolean;
}

export function Footer({ updatedAt, fallback = false, loading = false }: FooterProps) {
  return (
    <>
      <footer className="mt-14 border-t border-slate-200 bg-bps-navy text-slate-200">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4 sm:px-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded-xs bg-bps-blue" />
              <span className="inline-block h-3 w-3 rounded-xs bg-bps-green" />
              <span className="inline-block h-3 w-3 rounded-xs bg-bps-orange" />
              <span className="ml-1 text-base font-extrabold text-white">
                DINAMIKA 5107
              </span>
            </div>
           
          </div>

          <div className="space-y-2.5 text-xs">
            <h4 className="font-bold text-white uppercase tracking-wider">
              Kantor BPS Karangasem
            </h4>
            <p className="flex items-start gap-2 text-slate-300 leading-relaxed">
              <MapPin className="h-4 w-4 shrink-0 text-bps-orange mt-0.5" />
              <span>Jl. R.A. Kartini No.4 Amlapura</span>
            </p>
            <p className="text-slate-300">Email: bps5107@bps.go.id</p>
            <p className="text-slate-300">WhatsApp PST: +62 851 7997 5107</p>
          </div>

          <div className="space-y-2.5 text-xs">
            <h4 className="font-bold text-white uppercase tracking-wider">
              Jam Layanan PST
            </h4>
            <div className="flex items-start gap-2 text-slate-300">
              <Clock className="h-4 w-4 shrink-0 text-bps-green mt-0.5" />
              <div className="space-y-1">
                <p>Senin – Kamis: 08.00 – 15.30 WITA</p>
                <p>Jumat: 08.00 – 16.00 WITA</p>
                <p className="text-slate-400">
                  Sabtu, Minggu & Hari Libur: Tutup
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <h4 className="font-bold text-white uppercase tracking-wider">
              Tautan Resmi
            </h4>
            <ul className="space-y-1.5 text-slate-300">
              <li>
                <a
                  href="https://karangasemkab.bps.go.id"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                >
                  <span>Website BPS Kabupaten Karangasem</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
              <li>
                <a
                  href="https://ppid.bps.go.id/?mfd=5107"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                >
                  <span>PPID BPS Karangasem</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
              <li>
                <a
                  href="https://bali.bps.go.id"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                >
                  <span>BPS Provinsi Bali</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 bg-slate-950/30 py-4 text-center text-[11px] text-slate-400">
          <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1" role="status" aria-live="polite">
            {loading ? (
              <span className="inline-flex items-center gap-1.5">
                <RefreshCw className="h-3 w-3 animate-spin" /> Memuat data terbaru...
              </span>
            ) : (
              updatedAt && <span>Data diperbarui: {updatedAt} WITA</span>
            )}
            {!loading && fallback && (
              <span className="inline-flex items-center gap-1 text-amber-300">
                <TriangleAlert className="h-3 w-3" />
                Sebagian data memakai cadangan lokal (belum/gagal tersambung ke Google Sheets).
              </span>
            )}
          </p>
          <p className="mt-1">© {new Date().getFullYear()} IPDS BPS Kabupaten Karangasem (5107)</p>
        </div>
      </footer>

      {/* Floating WhatsApp PST Button */}
      <a
        href="https://wa.me/6285179975107?text=Halo%20PST%20BPS%20Kabupaten%20Karangasem%2C%20saya%20ingin%20berkonsultasi%20terkait%20data%20DINAMIKA."
        target="_blank"
        rel="noreferrer"
        aria-label="Hubungi WhatsApp Layanan Data BPS Karangasem"
        className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg hover:bg-emerald-700 hover:scale-105 transition-all"
      >
        <MessageCircle className="h-4 w-4" />
        <span className="hidden sm:inline">Layanan PST</span>
      </a>
    </>
  );
}
