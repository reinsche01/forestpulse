# Evaluasi Green Computing & Sustainable AI — ForestPulse

Dokumen ini menjelaskan konsep efisiensi komputasi, penghematan transfer data, dan pengurangan emisi jaringan yang diterapkan di balik layar **ForestPulse** (*Smart Forest Monitoring*). Metrik teknis ini dipisahkan dari antarmuka petugas agar tampilan operasional tetap fokus pada pemantauan hutan, sementara perhitungan efisiensinya tetap dicatat otomatis oleh sistem.

---

## 1. Metrik Efisiensi Data & Emisi (Dihitung di Backend)

Setiap hasil deteksi pada tabel `detection_events` tetap mencatat data teknis berikut melalui `src/lib/green-metrics.ts` dan `src/app/api/dashboard/route.ts`:

1. **Reduksi Bandwidth (`raw_image_bytes` vs `transmitted_bytes`)**
   - Mengukur selisih ukuran foto asli di perangkat terhadap ukuran data yang benar-benar dikirim ke server Supabase.
   - Rumus persentase penghematan: `(totalRawBytes - totalTransmittedBytes) / totalRawBytes × 100%`
2. **Estimasi Emisi Jaringan yang Dicegah (`co2_saved_grams`)**
   - Dihitung menggunakan pustaka **`@tgwf/co2`** (*The Green Web Foundation*) dengan model **Sustainable Web Design (SWD) v4**.
   - Membandingkan estimasi emisi $\text{CO}_2\text{e}$ antara skenario *cloud* konvensional (mengunggah semua foto mentah) dan skenario ForestPulse (hanya mengirim log ringkas ~240 B untuk foto aman, atau *thumbnail* terkompresi ~18 KB untuk foto ancaman).
3. **Waktu Inferensi Lokal (`inference_time_ms`)**
   - Mengukur durasi klasifikasi gambar yang dijalankan langsung di CPU browser pengguna menggunakan `onnxruntime-web` (WebAssembly) tanpa membutuhkan server GPU *cloud*.

---

## 2. Perbandingan Arsitektur Konvensional vs ForestPulse

| Parameter Evaluasi | Sistem Cloud Konvensional | ForestPulse (Green AI) |
| :--- | :--- | :--- |
| **Lokasi Eksekusi AI** | Server GPU Cloud aktif 24/7 | Browser / Perangkat Pengguna (ONNX WebAssembly) |
| **Pengiriman Foto Aman** | Semua foto (~2 MB/frame) diunggah | Disaring otomatis di perangkat (0 byte foto dikirim, hanya log ringkas ~240 B) |
| **Pengiriman Bukti Ancaman** | Resolusi penuh (~2 MB) | Kompresi klien via `<canvas>` (~18 KB per *thumbnail* ancaman) |
| **Arsitektur Model AI** | Model berat (ResNet/VGG) | `MobileNetV3-Small` format ONNX (~5,82 MB) |
| **Arsitektur Hosting** | VM selalu menyala (*idle power*) | Serverless *Scale-to-Zero* (Vercel + Supabase) |

---

## 3. Empat Prinsip Green Computing yang Diterapkan

### 1. Penyaringan Sisi Klien (*Client-Side Filtering* via `ONNX Runtime Web`)
Foto berkelas `Hutan_Normal` diklasifikasikan langsung di browser dan tidak pernah diunggah ke server atau database, sehingga menghemat *bandwidth* jaringan dan kapasitas penyimpanan.

### 2. Model Ringan (`MobileNetV3-Small` ONNX)
Menggunakan arsitektur ringan `MobileNetV3-Small` yang dilatih dengan PyTorch lalu diekspor ke ONNX (`forestpulse_fp32.onnx`, ~5,82 MB). Model ini cukup kecil untuk dijalankan langsung di browser dengan latensi cepat tanpa mengorbankan akurasi klasifikasi.

### 3. Kompresi Bukti Ancaman di Sisi Klien
Hanya *frame* yang terdeteksi sebagai ancaman (`Tebangan_Kayu` atau `Truk_Alat_Berat`) yang diunggah ke Supabase, setelah diperkecil dan dikompresi di HTML5 `<canvas>` menjadi *thumbnail* JPEG ringan (~15–25 KB).

### 4. Eco-Sleep Duty Cycling & Eco-Dark Mode UI
- Node kamera lapangan dimodelkan dengan mode `ECO_SLEEP` saat kondisi aman dan berpindah ke `ACTIVE_TRIGGER` hanya ketika ancaman terdeteksi.
- Antarmuka web memakai tema gelap (*Dark Mode*) secara *default* untuk membantu menekan konsumsi daya layar.
