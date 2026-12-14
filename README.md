# DINAMIKA v2 — Dashboard Indikator Strategis Kabupaten Karangasem (BPS 5107)

Migrasi penuh website **DINAMIKA** (`bps5107.github.io/dinamika`) dari embed Tableau Public ke aplikasi web modern **100% gratis, open-source, responsif di HP/tablet/desktop, dilengkapi peta resmi BPS (78 Desa Karangasem & 9 Kab/Kota Bali), data asli BPS s.d. 2025, serta integrasi live ke Google Sheets**.

## Fitur Utama

- **6 Halaman Indikator Lengkap (Selaras 100% dengan Workbook Tableau Asli):**
  1. **Penduduk:** Peta resmi **78 Desa/Kelurahan Karangasem** (`desa5107.shp`), Proyeksi 2020–2035, Proyeksi per Jenis Kelamin, Piramida & Tabel 16 Kelompok Umur (`0-4` s.d. `75+`), dan Daftar 78 Desa.
  2. **Kemiskinan:** Peta resmi se-Bali, Tren Persentase & Jumlah Penduduk Miskin (2003–2025), Garis Kemiskinan, Indeks Kedalaman (P1) & Keparahan (P2), serta **Rasio Gini**.
  3. **IPM:** Peta resmi se-Bali, Perkembangan IPM Karangasem vs Bali (2020–2025), dan 4 komponen penyusun (UHH, HLS, RLS, Pengeluaran per Kapita Disesuaikan).
  4. **Tenaga Kerja:** Peta TPT se-Bali, Series Pengangguran (2013–2025), Komposisi Angkatan Kerja (TPAK) vs Bukan Angkatan Kerja (BAK), dan Penduduk Usia Kerja.
  5. **Pertanian (KSA Padi):** Peta Luas Panen Padi / Produksi Padi / Produksi Beras se-Bali, Peringkat Kabupaten/Kota, serta Tren 2018–2025.
  6. **Ekonomi:** Pertumbuhan Ekonomi, PDRB ADHB & ADHK, PDRB Per Kapita ADHB, **Treemap 17 Lapangan Usaha Karangasem**, **Treemap Kontribusi PDRB se-Bali**, serta **IPH Mingguan (`M1`–`M5`)** dengan zoom slider.
- **Peta GeoJSON Resmi BPS Super Ringan:**
  - `public/geo/karangasem-desa.geojson` (78 desa resmi BPS — 88 KB)
  - `public/geo/bali-kabkot.geojson` (9 Kabupaten/Kota Bali resmi BPS — 48 KB)
- **Integrasi Google Sheets (10 Tab Rapi):** Edit angka di Google Sheets → grafik dan peta otomatis ter-update tanpa menyentuh kode.
- **Glosarium Resmi BPS & Ekspor 1 Klik:** Definisi resmi di tiap halaman + tombol **Unduh PNG** dan **Unduh CSV** pada setiap visualisasi.

---

## 1. Menjalankan di Lokal

```bash
npm install
npm run dev
```

---

## 2. Menghubungkan Google Sheets (10 Tab Data Resmi)

1. Buka [sheets.new](https://sheets.new) untuk membuat 1 Google Spreadsheet baru.
2. Impor ke-10 file CSV berisi data asli BPS s.d. 2025 dari folder `templates/google-sheets/` (atau unduh langsung dari tombol **Google Sheets** di kanan atas website) ke masing-masing tab dengan nama persis sama:

| Halaman | Nama Tab Sheet | Kolom Wajib |
| :--- | :--- | :--- |
| Penduduk | `penduduk_desa` | `iddesa, desa, kecamatan, tahun, laki_laki, perempuan, jumlah_penduduk` |
| Penduduk | `penduduk_proyeksi` | `tahun, laki_laki_ribu, perempuan_ribu, total_ribu, rasio_jenis_kelamin` |
| Penduduk | `penduduk_umur` | `tahun, kelompok_umur, laki_laki_ribu, perempuan_ribu, total_ribu` |
| Kemiskinan | `kemiskinan` | `tahun, kabkot, persen_miskin, jumlah_miskin_ribu, garis_kemiskinan, indeks_kedalaman_p1, indeks_keparahan_p2, rasio_gini` |
| IPM | `ipm` | `tahun, kabkot, ipm, uhh, hls, rls, pengeluaran_riil, pertumbuhan_ipm` |
| Tenaga Kerja | `tenaga_kerja` | `tahun, kabkot, penduduk_usia_kerja, angkatan_kerja, tpak, bak, tpt, banyaknya_pengangguran` |
| Pertanian | `pertanian` | `tahun, kabkot, luas_panen_ha, produksi_padi_ton, produksi_beras_ton` |
| Ekonomi | `ekonomi_pdrb` | `tahun, kabkot, pdrb_adhb_miliar, pdrb_adhk_miliar, kontribusi_persen, pertumbuhan_ekonomi, pdrb_perkapita_ribu` |
| Ekonomi | `ekonomi_lapus` | `tahun, kabkot, lapangan_usaha, distribusi_persen` |
| Ekonomi | `ekonomi_iph` | `tahun, bulan, minggu, periode, iph` |

3. Klik **Share → General access → Anyone with the link (Viewer)** *(atau `File → Share → Publish to web`)*.
4. Tempelkan URL/ID spreadsheet pada modal **Google Sheets** di website (untuk uji cepat) atau simpan ke variabel `VITE_GOOGLE_SHEET_ID` di `.env` / Environment Variables hosting.

---

## 3. Panduan Deploy

* **Demo / Staging di Vercel:** Import repo GitHub → framework otomatis terdeteksi **Vite** (`vercel.json` siap pakai) → isi `VITE_GOOGLE_SHEET_ID` → Deploy.
* **Produksi Resmi di Cloudflare Pages (Gratis & Unlimited Bandwidth):** Connect Git → Build command `npm run build`, Output directory `dist` (`public/_redirects` siap pakai).
* **Produksi Resmi di GitHub Pages (`bps5107.github.io/dinamika`):** Aktifkan **Settings → Pages → Source: GitHub Actions** — workflow `.github/workflows/deploy-gh-pages.yml` sudah siap.
