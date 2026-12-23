# ForestPulse — Smart Forest Monitoring & Green AI

Aplikasi web **Full Stack JavaScript/TypeScript** untuk deteksi dini pembalakan liar (*illegal logging*) dan deforestasi berbasis anomali dengan pendekatan **Green Computing & Sustainable AI**.

## Fitur Utama
- **Dashboard Pemantauan (`/`)**: KPI kawasan hutan, peta interaktif Leaflet, feed alert + rekomendasi patroli, dan grafik Recharts.
- **Edge AI Detector & Simulator (`/detect`)**: Inferensi gambar langsung di browser (`onnxruntime-web`) menggunakan model PyTorch yang diekspor ke `.onnx`. Foto berkelas `Hutan_Normal` disaring di sisi klien (tidak dikirim ke server), sedangkan ancaman dikompresi ke thumbnail ringan (~18 KB) sebelum masuk ke Supabase.
- **Pengelolaan Data (`/data`)**: CRUD Zona Hutan, CRUD Node Kamera Trap (termasuk toggle `ECO_SLEEP` / `ACTIVE_TRIGGER`), dan verifikasi insiden oleh petugas.
- **Laporan (`/reports`)**: Filter laporan insiden & export ke **PDF** (`jspdf` + `jspdf-autotable`) dan **CSV**.
- **Evaluasi Green Metrics**: Dokumentasi lengkap perhitungan penghematan *bandwidth*, optimasi model ONNX INT8, dan emisi $\text{CO}_2$ jaringan (`@tgwf/co2` SWD v4) tersedia di [GREEN_METRICS.md](./GREEN_METRICS.md).

---

## Langkah Setup Lokal

### 1. Install Dependency
```bash
npm install
```

### 2. Konfigurasi Database Supabase (Tanpa Prisma)
1. Buat project baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** di dashboard Supabase, lalu jalankan seluruh isi file `supabase/schema.sql` untuk membuat tabel `forest_zones`, `camera_nodes`, dan `detection_events`.
3. Buka **Project Settings → API**, salin **Project URL** dan **service_role** (atau **anon**) key.
4. Salin `.env.example` menjadi `.env`, lalu isi:
   ```env
   SUPABASE_URL="https://[PROJECT-REF].supabase.co"
   SUPABASE_SERVICE_ROLE_KEY="[YOUR-SUPABASE-SERVICE-ROLE-KEY]"
   ADMIN_USERNAME="petugas"
   ADMIN_PASSWORD="password-petugas-kuat"
   AUTH_SECRET="string-acak-minimal-32-karakter"
   ```

### 3. Jalankan Aplikasi & Isi Data Demo
```bash
npm run dev
```
Buka `http://localhost:3000`, lalu klik tombol **"Isi Data Demo Sekarang"** di halaman Dashboard (memanggil `/api/seed`).

---

## Memasang Model PyTorch dari Google Colab
Secara default aplikasi sudah berjalan dengan **Mode Simulasi** agar langsung bisa didemokan. Setelah selesai melatih model `MobileNetV3-Small` di Google Colab:

1. Ekspor model PyTorch ke format ONNX + kuantisasi INT8 (`forestpulse_int8.onnx`) dan simpan urutan kelas (`labels.json`).
2. Letakkan kedua file tersebut ke folder:
   - `public/model/forestpulse_int8.onnx` (atau `forestpulse_fp32.onnx`)
   - `public/model/labels.json`
3. Halaman `/detect` akan otomatis mendeteksi model tersebut dan beralih ke mode **`ONNX Live`**.

---

## Deploy ke Vercel
1. Push repository ini ke GitHub (pastikan `.env` tidak ikut ter-commit).
2. Import repository di [Vercel](https://vercel.com).
3. Tambahkan Environment Variables `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, dan `AUTH_SECRET`.
4. Klik **Deploy**.
