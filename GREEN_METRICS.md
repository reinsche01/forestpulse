# Evaluasi Green Computing & Sustainable AI — ForestPulse

Dokumen ini menjelaskan metrik efisiensi komputasi dan dampak lingkungan yang diterapkan pada arsitektur **ForestPulse** (*Smart Forest Monitoring*).

---

## 1. Metrik Evaluasi Utama

Metrik berikut dihitung secara langsung dari log deteksi yang tersimpan di database dan ditampilkan ringkasannya di Dashboard (`/`) serta Laporan (`/reports`):

1. **Reduksi Bandwidth (`bandwidthSavedPct`)**
   - Mengukur persentase ukuran data yang berhasil dihemat dibanding mengirim semua gambar mentah (`rawImageBytes` vs `transmittedBytes`).
   - Rumus: `(totalRawBytes - totalTransmittedBytes) / totalRawBytes × 100%`
2. **Emisi Jaringan yang Dicegah (`co2SavedGrams`)**
   - Dihitung menggunakan pustaka **`@tgwf/co2`** (*The Green Web Foundation*) dengan model **Sustainable Web Design (SWD) v4**.
   - Membandingkan estimasi emisi $\text{CO}_2\text{e}$ jika seluruh frame mentah diunggah ke *cloud* (*baseline*) terhadap emisi aktual setelah penyaringan di *edge* dan kompresi *thumbnail*.
3. **Rata-rata Latensi Inferensi (`avgInferenceMs`)**
   - Waktu eksekusi klasifikasi gambar langsung di CPU browser pengguna melalui `onnxruntime-web` (WebAssembly) tanpa membebani server GPU *cloud*.
4. **Karbon Hutan Terjaga (`totalProtectedCarbonTon`)**
   - Total estimasi stok karbon (dalam ton $\text{CO}_2\text{e}$) dari seluruh blok zona hutan yang dipantau (`areaHa × carbonStockPerHa`).

---

## 2. Perbandingan Arsitektur Konvensional vs ForestPulse

| Parameter Evaluasi | Sistem Cloud Konvensional | ForestPulse (Green AI) |
| :--- | :--- | :--- |
| **Lokasi Eksekusi AI** | Server GPU Cloud aktif 24/7 | Browser / Edge Node (ONNX WebAssembly) |
| **Pengiriman Foto Aman** | Semua foto (~2 MB/frame) diunggah | Dibuang di *edge* (0 byte foto dikirim, hanya log ringkas ~240 B) |
| **Pengiriman Bukti Ancaman** | Resolusi penuh (~2 MB) | Kompresi klien (~18 KB per *thumbnail* ancaman) |
| **Optimasi Model PyTorch** | Model besar (ResNet/VGG FP32) | `MobileNetV3-Small` + Dynamic INT8 Quantization (~1,66 MB) |
| **Arsitektur Hosting** | VM selalu menyala (*idle power*) | Serverless *Scale-to-Zero* (Vercel + Supabase) |

---

## 3. Empat Prinsip Green AI & Sustainable Computing

### 1. Client-Side Edge Filtering (`ONNX Runtime Web`)
Foto berkelas `Hutan_Normal` diklasifikasi dan langsung dibuang di browser/*edge* tanpa mengirim gambar mentah ke *cloud*. Hanya log telemetri ringkas yang dicatat untuk menghitung penghematan *bandwidth*.

### 2. Model Ringan + Kuantisasi INT8
Menggunakan arsitektur `MobileNetV3-Small` yang dilatih dengan PyTorch lalu dikuantisasi dinamis ke format **INT8 ONNX** (`forestpulse_int8.onnx`). Langkah ini memangkas ukuran model dari ~5,8 MB (FP32) menjadi ~1,66 MB (hemat ~71%) serta mempercepat inferensi CPU.

### 3. Kompresi Gambar Pelanggaran di Sisi Klien
Hanya *frame* yang terdeteksi sebagai ancaman (`Tebangan_Kayu` atau `Truk_Alat_Berat`) yang dikirim ke Supabase, itu pun setelah diperkecil dan dikompresi melalui HTML5 `<canvas>` menjadi *thumbnail* JPEG ringan (~15–25 KB).

### 4. Eco-Sleep Duty Cycling & Eco-Dark Mode UI
- Node kamera lapangan dimodelkan dengan mode `ECO_SLEEP` saat kondisi aman dan berpindah ke `ACTIVE_TRIGGER` hanya ketika ancaman terdeteksi.
- Antarmuka web memakai tema gelap (*Dark Mode*) secara *default* untuk mengurangi konsumsi daya layar (khususnya panel OLED).
