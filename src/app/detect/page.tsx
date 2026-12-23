"use client";

import { useEffect, useState } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  Cpu,
  ImagePlus,
  Loader2,
  Play,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { formatClassName } from "@/components/StatusBadges";
import { formatBytes } from "@/lib/green-metrics";
import { classifyImageAtEdge, type EdgeInferenceResult } from "@/lib/onnx-classifier";
import type { CameraNodeDTO, DetectionEventDTO } from "@/lib/types";

export default function DetectPage() {
  const [nodes, setNodes] = useState<CameraNodeDTO[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string>("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [processing, setProcessing] = useState(false);
  const [batchRunning, setBatchRunning] = useState(false);
  const [result, setResult] = useState<EdgeInferenceResult | null>(null);
  const [savedEvent, setSavedEvent] = useState<DetectionEventDTO | null>(null);
  const [batchMessage, setBatchMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/nodes")
      .then((res) => res.json())
      .then((data: CameraNodeDTO[]) => {
        if (Array.isArray(data) && data.length > 0) {
          setNodes(data);
          setSelectedNodeId(data[0].id);
        }
      })
      .catch(() => setError("Gagal memuat daftar node kamera."));
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setResult(null);
    setSavedEvent(null);
    setError(null);
    const reader = new FileReader();
    reader.onload = () => setPreviewUrl(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(file);
  };

  const handleRunEdgeAI = async () => {
    if (!selectedFile || !selectedNodeId) {
      setError("Pilih node kamera dan unggah 1 gambar terlebih dahulu.");
      return;
    }

    setProcessing(true);
    setError(null);
    setBatchMessage(null);

    try {
      const inference = await classifyImageAtEdge(selectedFile);
      setResult(inference);

      const res = await fetch("/api/detections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nodeId: selectedNodeId,
          predictedClass: inference.predictedClass,
          confidence: inference.confidence,
          rawImageBytes: inference.rawImageBytes,
          transmittedBytes: inference.transmittedBytes,
          inferenceTimeMs: inference.inferenceTimeMs,
          thumbnailBase64: inference.compressedThumbnailBase64,
        }),
      });

      const saved = await res.json();
      if (!res.ok) throw new Error(saved.error ?? "Gagal menyimpan hasil deteksi");
      setSavedEvent(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses gambar");
    } finally {
      setProcessing(false);
    }
  };

  const handleBatchSimulation = async () => {
    if (nodes.length === 0) {
      setError("Belum ada node kamera. Isi data demo di Dashboard terlebih dahulu.");
      return;
    }
    setBatchRunning(true);
    setError(null);
    setBatchMessage(null);

    const scenarios = [
      { cls: "Hutan_Normal", conf: 0.96, raw: 2_100_000 },
      { cls: "Hutan_Normal", conf: 0.94, raw: 1_950_000 },
      { cls: "Hutan_Normal", conf: 0.97, raw: 2_320_000 },
      { cls: "Truk_Alat_Berat", conf: 0.88, raw: 2_050_000 },
      { cls: "Hutan_Normal", conf: 0.93, raw: 1_880_000 },
      { cls: "Hutan_Normal", conf: 0.95, raw: 2_210_000 },
      { cls: "Tebangan_Kayu", conf: 0.91, raw: 2_180_000 },
      { cls: "Hutan_Normal", conf: 0.98, raw: 1_990_000 },
    ];

    try {
      let filtered = 0;
      let threats = 0;

      for (let i = 0; i < scenarios.length; i++) {
        const s = scenarios[i];
        const node = nodes[i % nodes.length];
        const isThreat = s.cls !== "Hutan_Normal";
        if (isThreat) threats++;
        else filtered++;

        await fetch("/api/detections", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nodeId: node.id,
            predictedClass: s.cls,
            confidence: s.conf,
            rawImageBytes: s.raw,
            transmittedBytes: isThreat ? 18_500 : 240,
            inferenceTimeMs: 32 + (i % 9) * 2,
          }),
        });
      }

      setBatchMessage(
        `Simulasi selesai: 8 foto kamera diproses (${filtered} foto aman disaring otomatis, ${threats} ancaman dikirim ke server).`
      );
    } catch {
      setError("Gagal menjalankan simulasi batch.");
    } finally {
      setBatchRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Cek Foto Kamera</h1>
          <p className="text-sm text-emerald-100/65 mt-1">
            Unggah foto kamera pengawas untuk mendeteksi aktivitas pembalakan liar secara otomatis langsung di perangkat.
          </p>
        </div>

        <button
          onClick={handleBatchSimulation}
          disabled={batchRunning || nodes.length === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-sm font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
        >
          {batchRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          Simulasi 8 Frame Camera Trap
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-200">
          {error}
        </div>
      )}

      {batchMessage && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3.5 text-sm text-emerald-200">
          {batchMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload & Input Card */}
        <div className="rounded-2xl border border-emerald-900/60 bg-forest-900/70 p-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-300/80 mb-2">
              1. Pilih Node Kamera Lapangan
            </label>
            <select
              value={selectedNodeId}
              onChange={(e) => setSelectedNodeId(e.target.value)}
              className="w-full rounded-xl border border-emerald-800/80 bg-forest-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
            >
              {nodes.length === 0 ? (
                <option value="">Belum ada node kamera</option>
              ) : (
                nodes.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.nodeCode} — {node.zone?.name} ({node.powerMode})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-300/80 mb-2">
              2. Unggah Gambar Camera Trap / Uji Coba
            </label>
            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-800/80 bg-forest-950/60 p-6 text-center cursor-pointer hover:border-emerald-500/60 transition">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Preview input"
                  className="max-h-56 rounded-xl object-contain"
                />
              ) : (
                <>
                  <ImagePlus className="h-10 w-10 text-emerald-400 mb-2" />
                  <p className="text-sm font-medium text-white">
                    Klik untuk pilih gambar (.jpg / .png / .webp)
                  </p>
                  <p className="text-xs text-emerald-200/60 mt-1">
                    Foto diperiksa langsung di perangkat sebelum dikirim ke server
                  </p>
                </>
              )}
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>
            {selectedFile && (
              <p className="text-xs text-emerald-200/75 mt-2">
                File: <span className="font-medium text-white">{selectedFile.name}</span> • Ukuran asli:{" "}
                <span className="font-semibold text-emerald-300">
                  {formatBytes(selectedFile.size)}
                </span>
              </p>
            )}
          </div>

          <button
            onClick={handleRunEdgeAI}
            disabled={processing || !selectedFile || !selectedNodeId}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-forest-950 hover:bg-emerald-400 disabled:opacity-50 transition"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sedang Menganalisis Foto...
              </>
            ) : (
              <>
                <UploadCloud className="h-4 w-4" />
                Analisis Foto & Kirim Log
              </>
            )}
          </button>
        </div>

        {/* Result & Green Pipeline */}
        <div className="rounded-2xl border border-emerald-900/60 bg-forest-900/70 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Hasil Deteksi & Rekomendasi</h2>
            {result && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
                <Cpu className="h-3.5 w-3.5" />
                {result.engineMode === "ONNX_LIVE" ? "AI Aktif" : "Mode Simulasi"}
              </span>
            )}
          </div>

          {!result ? (
            <div className="rounded-xl border border-emerald-900/60 bg-forest-950/60 p-8 text-center text-sm text-emerald-200/65 space-y-2">
              <Sparkles className="h-8 w-8 text-emerald-400/70 mx-auto" />
              <p>Hasil deteksi AI dan rekomendasi tindakan akan muncul di sini.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Decision Banner */}
              {result.predictedClass === "Hutan_Normal" ? (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-4 flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                  <p className="font-semibold text-emerald-200">
                    Hutan Normal — Kondisi Aman
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 p-4 flex items-start gap-3">
                  <AlertOctagon className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-rose-200">
                      Ancaman Terdeteksi: {formatClassName(result.predictedClass)}
                    </p>
                    <p className="text-xs text-rose-100/85 mt-1">
                      {savedEvent?.recommendation ??
                        "Foto dikompresi menjadi thumbnail ringan sebelum dikirim ke pusat patroli."}
                    </p>
                  </div>
                </div>
              )}

              {/* Probabilities */}
              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300/80">
                  Skor Probabilitas Kelas
                </p>
                {result.probabilities.map((item) => (
                  <div key={item.label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-white font-medium">{formatClassName(item.label)}</span>
                      <span className="text-emerald-300 font-semibold">
                        {(item.probability * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-forest-950 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${item.label === "Hutan_Normal" ? "bg-emerald-500" : "bg-rose-500"
                          }`}
                        style={{ width: `${Math.round(item.probability * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
