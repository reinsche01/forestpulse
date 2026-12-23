"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Database,
  Radio,
  RefreshCw,
  Zap,
} from "lucide-react";
import { DashboardCharts } from "@/components/DashboardCharts";
import { ActionStatusBadge, RiskBadge, formatClassName } from "@/components/StatusBadges";
import type { CameraNodeDTO, DetectionEventDTO, ForestZoneDTO } from "@/lib/types";

const ForestMap = dynamic(() => import("@/components/ForestMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[320px] w-full rounded-xl border border-emerald-900/60 bg-forest-950/80 flex items-center justify-center text-sm text-emerald-300/70">
      Memuat peta kawasan hutan...
    </div>
  ),
});

interface DashboardResponse {
  summary: {
    totalZones: number;
    totalNodes: number;
    ecoSleepNodes: number;
    activeTriggerNodes: number;
    totalDetections: number;
    criticalAlerts: number;
    filteredAtEdgeCount: number;
  };
  zones: ForestZoneDTO[];
  nodes: CameraNodeDTO[];
  recentAlerts: DetectionEventDTO[];
  charts: {
    classDistribution: { name: string; count: number }[];
    hourlyTrend: { hour: string; threats: number; normalFiltered: number }[];
  };
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Gagal memuat dashboard");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSeedDemo = async (reset = false) => {
    setSeeding(true);
    setError(null);
    try {
      const res = await fetch("/api/seed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reset }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Gagal mengisi data demo");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal seed data");
    } finally {
      setSeeding(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex h-[70vh] items-center justify-center text-emerald-300/80 text-sm">
        Memuat dashboard ForestPulse...
      </div>
    );
  }

  const summary = data?.summary;
  const isEmpty = !summary || (summary.totalZones === 0 && summary.totalDetections === 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300 border border-emerald-500/30">
            <Radio className="h-3.5 w-3.5 animate-pulse" />
            Pemantauan Hutan Cerdas • Filter Otomatis
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-2">
            Dashboard Pemantauan Hutan
          </h1>
          <p className="text-sm text-emerald-100/65 mt-1">
            Deteksi dini pembalakan liar & pengawasan kawasan hutan secara otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/detect"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-forest-950 hover:bg-emerald-400 transition"
          >
            <Camera className="h-4 w-4" />
            Cek Foto Kamera
          </Link>
          <button
            onClick={loadDashboard}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-800 bg-forest-900 px-3.5 py-2.5 text-sm font-medium text-emerald-200 hover:bg-forest-800 transition"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          <p className="font-semibold">Koneksi / Database Error</p>
          <p className="mt-1 opacity-85">{error}</p>
        </div>
      )}

      {isEmpty ? (
        <div className="rounded-2xl border border-emerald-800/60 bg-forest-900/70 p-8 text-center space-y-4">
          <Database className="h-10 w-10 text-emerald-400 mx-auto" />
          <h2 className="text-xl font-semibold text-white">Database Supabase Masih Kosong</h2>
          <p className="text-sm text-emerald-100/70 max-w-lg mx-auto">
            Klik tombol di bawah untuk mengisi contoh zona hutan konservasi, node kamera trap, dan log deteksi awal agar seluruh grafik, peta, dan laporan siap didemokan.
          </p>
          <button
            onClick={() => handleSeedDemo(false)}
            disabled={seeding}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-forest-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {seeding ? "Mengisi Data..." : "Isi Data Demo Sekarang"}
          </button>
        </div>
      ) : (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-emerald-900/60 bg-forest-900/70 p-5">
              <div className="flex items-center justify-between text-emerald-300/80 text-xs font-medium">
                <span>ALERT ANCAMAN AKTIF</span>
                <AlertTriangle className="h-4 w-4 text-rose-400" />
              </div>
              <p className="text-3xl font-bold text-white mt-2">{summary.criticalAlerts}</p>
              <p className="text-xs text-emerald-100/60 mt-1">
                Dari total {summary.totalDetections} frame diproses ({summary.filteredAtEdgeCount} aman disaring)
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-900/60 bg-forest-900/70 p-5">
              <div className="flex items-center justify-between text-emerald-300/80 text-xs font-medium">
                <span>NODE KAMERA (ECO-SLEEP)</span>
                <Zap className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="text-3xl font-bold text-white mt-2">
                {summary.ecoSleepNodes}/{summary.totalNodes}
              </p>
              <p className="text-xs text-emerald-100/60 mt-1">
                {summary.activeTriggerNodes} node dalam mode aktif tanggap darurat
              </p>
            </div>
          </div>

          {/* Map & Live Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
            <div className="lg:col-span-3 rounded-2xl border border-emerald-900/60 bg-forest-900/70 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">Peta Sebaran Zona Hutan</h2>
                  <p className="text-xs text-emerald-200/65">
                    Klik titik zona untuk melihat luas kawasan, stok karbon, dan jumlah node kamera
                  </p>
                </div>
                <div className="hidden sm:flex items-center gap-3 text-[11px] text-emerald-100/70">
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Aman
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Waspada
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Kritis
                  </span>
                </div>
              </div>
              <ForestMap zones={data.zones} />
            </div>

            <div className="lg:col-span-2 rounded-2xl border border-emerald-900/60 bg-forest-900/70 p-5 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-base font-semibold text-white">Feed Deteksi & Rekomendasi</h2>
                  <p className="text-xs text-emerald-200/65">
                    Rekomendasi tindakan cepat untuk tim patroli lapangan
                  </p>
                </div>
                <Link
                  href="/data"
                  className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
                >
                  Lihat Semua →
                </Link>
              </div>

              <div className="space-y-3 overflow-y-auto max-h-[320px] pr-1">
                {data.recentAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="rounded-xl border border-emerald-900/60 bg-forest-950/70 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">
                        {formatClassName(alert.predictedClass)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <RiskBadge level={alert.riskLevel} />
                        <ActionStatusBadge status={alert.actionStatus} />
                      </div>
                    </div>
                    <p className="text-xs text-emerald-100/75 leading-relaxed">
                      {alert.recommendation}
                    </p>
                    <div className="text-[11px] text-emerald-300/65">
                      {alert.node?.nodeCode} • {alert.node?.zone.code}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Charts */}
          <DashboardCharts
            classDistribution={data.charts.classDistribution}
            hourlyTrend={data.charts.hourlyTrend}
          />

          {/* Quick Demo Reset */}
          <div className="flex justify-end">
            <button
              onClick={() => handleSeedDemo(true)}
              disabled={seeding}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-medium underline underline-offset-4 disabled:opacity-50"
            >
              {seeding ? "Mereset..." : "Reset Ulang Data Demo"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
