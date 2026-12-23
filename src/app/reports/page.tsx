"use client";

import { useCallback, useEffect, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Download, FileSpreadsheet, Filter } from "lucide-react";
import { ActionStatusBadge, RiskBadge, formatClassName } from "@/components/StatusBadges";
import { formatBytes } from "@/lib/green-metrics";
import type { DetectionEventDTO, ForestZoneDTO } from "@/lib/types";

export default function ReportsPage() {
  const [zones, setZones] = useState<ForestZoneDTO[]>([]);
  const [detections, setDetections] = useState<DetectionEventDTO[]>([]);
  const [zoneId, setZoneId] = useState("ALL");
  const [actionStatus, setActionStatus] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "200" });
      if (zoneId !== "ALL") params.set("zoneId", zoneId);
      if (actionStatus !== "ALL") params.set("actionStatus", actionStatus);
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);

      const [dRes, zRes] = await Promise.all([
        fetch(`/api/detections?${params.toString()}`),
        fetch("/api/zones"),
      ]);
      const [dData, zData] = await Promise.all([dRes.json(), zRes.json()]);
      if (Array.isArray(dData)) setDetections(dData);
      if (Array.isArray(zData)) setZones(zData);
    } finally {
      setLoading(false);
    }
  }, [zoneId, actionStatus, fromDate, toDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const totalRaw = detections.reduce((acc, d) => acc + d.rawImageBytes, 0);
  const totalTx = detections.reduce((acc, d) => acc + d.transmittedBytes, 0);
  const totalCo2Saved = detections.reduce((acc, d) => acc + d.co2SavedGrams, 0);
  const confirmedIllegal = detections.filter(
    (d) => d.actionStatus === "CONFIRMED_ILLEGAL"
  ).length;

  const handleExportPDF = () => {
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(16);
    doc.text("Laporan Pemantauan Hutan & Efisiensi Green AI — ForestPulse", 14, 16);
    doc.setFontSize(10);
    doc.text(
      `Total Kejadian: ${detections.length} | Terkonfirmasi Ilegal: ${confirmedIllegal} | Hemat Data: ${formatBytes(
        Math.max(0, totalRaw - totalTx)
      )} | Emisi Dicegah: ${totalCo2Saved.toFixed(4)} g CO2e`,
      14,
      23
    );

    const rows = detections.map((d) => [
      new Date(d.createdAt).toLocaleString("id-ID"),
      d.node?.zone.name ?? "-",
      d.node?.nodeCode ?? "-",
      formatClassName(d.predictedClass),
      `${Math.round(d.confidence * 100)}%`,
      d.riskLevel,
      d.actionStatus,
      `${formatBytes(d.rawImageBytes)} -> ${formatBytes(d.transmittedBytes)}`,
      `${d.co2SavedGrams.toFixed(4)} g`,
    ]);

    autoTable(doc, {
      head: [
        [
          "Waktu",
          "Zona Hutan",
          "Node",
          "Kelas AI",
          "Yakin",
          "Risiko",
          "Status",
          "Efisiensi Data",
          "CO2 Dicegah",
        ],
      ],
      body: rows,
      startY: 29,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [16, 185, 129], textColor: [5, 13, 10] },
    });

    doc.save("laporan-forestpulse.pdf");
  };

  const handleExportCSV = () => {
    const header = [
      "Waktu",
      "Zona",
      "Node",
      "Prediksi_AI",
      "Confidence",
      "Risiko",
      "Status",
      "Raw_Bytes",
      "Transmitted_Bytes",
      "CO2_Saved_Grams",
      "Catatan",
    ].join(",");

    const lines = detections.map((d) =>
      [
        `"${new Date(d.createdAt).toISOString()}"`,
        `"${d.node?.zone.name ?? "-"}"`,
        `"${d.node?.nodeCode ?? "-"}"`,
        `"${d.predictedClass}"`,
        d.confidence,
        d.riskLevel,
        d.actionStatus,
        d.rawImageBytes,
        d.transmittedBytes,
        d.co2SavedGrams,
        `"${(d.patrolNotes ?? "").replaceAll('"', '""')}"`,
      ].join(",")
    );

    const blob = new Blob([[header, ...lines].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "laporan-forestpulse.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Laporan Konservasi & Audit Data</h1>
          <p className="text-sm text-emerald-100/65 mt-1">
            Saring histori insiden pembalakan liar dan ekspor laporan siap cetak (PDF / CSV).
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={handleExportCSV}
            disabled={detections.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-700 bg-forest-900 px-4 py-2.5 text-sm font-medium text-emerald-200 hover:bg-forest-800 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export CSV
          </button>
          <button
            onClick={handleExportPDF}
            disabled={detections.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-forest-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-emerald-900/60 bg-forest-900/70 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="text-xs text-emerald-300/80 block mb-1">Zona Hutan</label>
          <select
            value={zoneId}
            onChange={(e) => setZoneId(e.target.value)}
            className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
          >
            <option value="ALL">Semua Zona</option>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.code} — {z.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs text-emerald-300/80 block mb-1">Status Tindakan</label>
          <select
            value={actionStatus}
            onChange={(e) => setActionStatus(e.target.value)}
            className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
          >
            <option value="ALL">Semua Status</option>
            <option value="PENDING_REVIEW">Perlu Verifikasi</option>
            <option value="CONFIRMED_ILLEGAL">Pembalakan Ilegal</option>
            <option value="LEGAL_ACTIVITY">Aktivitas Legal</option>
            <option value="FALSE_ALARM">False Alarm</option>
            <option value="FILTERED_AT_EDGE">Disaring Otomatis</option>
          </select>
        </div>

        <div>
          <label className="text-xs text-emerald-300/80 block mb-1">Dari Tanggal</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label className="text-xs text-emerald-300/80 block mb-1">Sampai Tanggal</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
          />
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-emerald-900/60 bg-forest-900/60 p-4">
          <p className="text-xs text-emerald-200/70">Total Baris Laporan</p>
          <p className="text-2xl font-bold text-white mt-1">{detections.length}</p>
        </div>
        <div className="rounded-xl border border-emerald-900/60 bg-forest-900/60 p-4">
          <p className="text-xs text-emerald-200/70">Terkonfirmasi Pembalakan</p>
          <p className="text-2xl font-bold text-rose-400 mt-1">{confirmedIllegal}</p>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-emerald-900/60 bg-forest-900/70 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-forest-950/90 text-emerald-300 uppercase">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Zona & Node</th>
                <th className="px-4 py-3">Klasifikasi AI</th>
                <th className="px-4 py-3">Risiko</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-900/50">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-emerald-200/70">
                    Memuat data laporan...
                  </td>
                </tr>
              ) : detections.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-emerald-200/70">
                    <Filter className="h-5 w-5 mx-auto mb-1 opacity-70" />
                    Tidak ada data yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                detections.map((d) => (
                  <tr key={d.id} className="hover:bg-forest-800/40">
                    <td className="px-4 py-3 whitespace-nowrap text-emerald-100/80">
                      {new Date(d.createdAt).toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-white">{d.node?.zone.name}</p>
                      <p className="text-[11px] text-emerald-300/70">{d.node?.nodeCode}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-white">
                        {formatClassName(d.predictedClass)}
                      </span>
                      <span className="text-emerald-300/75 ml-1.5">
                        ({Math.round(d.confidence * 100)}%)
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <RiskBadge level={d.riskLevel} />
                    </td>
                    <td className="px-4 py-3">
                      <ActionStatusBadge status={d.actionStatus} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
