"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Plus, Trash2, Zap } from "lucide-react";
import { ActionStatusBadge, RiskBadge, formatClassName } from "@/components/StatusBadges";
import { formatBytes } from "@/lib/green-metrics";
import type {
  ActionStatus,
  CameraNodeDTO,
  DetectionEventDTO,
  ForestZoneDTO,
  RiskLevel,
} from "@/lib/types";

type ActiveTab = "zones" | "nodes" | "detections";

export default function DataManagementPage() {
  const [tab, setTab] = useState<ActiveTab>("zones");
  const [zones, setZones] = useState<ForestZoneDTO[]>([]);
  const [nodes, setNodes] = useState<CameraNodeDTO[]>([]);
  const [detections, setDetections] = useState<DetectionEventDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  // New Zone Form
  const [zoneForm, setZoneForm] = useState({
    code: "",
    name: "",
    areaHa: "250",
    carbonStockPerHa: "190",
    latitude: "-2.25",
    longitude: "113.95",
    riskLevel: "LOW" as RiskLevel,
    description: "",
  });

  // New Node Form
  const [nodeForm, setNodeForm] = useState({
    nodeCode: "",
    zoneId: "",
    batteryPct: "95",
    solarInputW: "4.6",
  });

  // Detection Verification Notes
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [zRes, nRes, dRes] = await Promise.all([
        fetch("/api/zones"),
        fetch("/api/nodes"),
        fetch("/api/detections?limit=60"),
      ]);
      const [zData, nData, dData] = await Promise.all([zRes.json(), nRes.json(), dRes.json()]);
      if (Array.isArray(zData)) {
        setZones(zData);
        if (zData.length > 0 && !nodeForm.zoneId) {
          setNodeForm((prev) => ({ ...prev, zoneId: zData[0].id }));
        }
      }
      if (Array.isArray(nData)) setNodes(nData);
      if (Array.isArray(dData)) setDetections(dData);
    } finally {
      setLoading(false);
    }
  }, [nodeForm.zoneId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/zones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(zoneForm),
    });
    if (res.ok) {
      setZoneForm({
        code: "",
        name: "",
        areaHa: "250",
        carbonStockPerHa: "190",
        latitude: "-2.25",
        longitude: "113.95",
        riskLevel: "LOW",
        description: "",
      });
      setFeedback("Zona hutan baru berhasil ditambahkan.");
      await fetchAll();
    } else {
      const err = await res.json();
      setFeedback(err.error ?? "Gagal menambah zona.");
    }
  };

  const handleDeleteZone = async (id: string) => {
    await fetch(`/api/zones/${id}`, { method: "DELETE" });
    await fetchAll();
  };

  const handleCreateNode = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/nodes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nodeForm),
    });
    if (res.ok) {
      setNodeForm((prev) => ({ ...prev, nodeCode: "" }));
      setFeedback("Node kamera baru berhasil ditambahkan.");
      await fetchAll();
    } else {
      const err = await res.json();
      setFeedback(err.error ?? "Gagal menambah node.");
    }
  };

  const handleToggleNodeMode = async (node: CameraNodeDTO) => {
    const nextMode = node.powerMode === "ECO_SLEEP" ? "ACTIVE_TRIGGER" : "ECO_SLEEP";
    await fetch(`/api/nodes/${node.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ powerMode: nextMode }),
    });
    await fetchAll();
  };

  const handleDeleteNode = async (id: string) => {
    await fetch(`/api/nodes/${id}`, { method: "DELETE" });
    await fetchAll();
  };

  const handleVerifyDetection = async (id: string, actionStatus: ActionStatus) => {
    await fetch(`/api/detections/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actionStatus,
        patrolNotes: notesMap[id] ?? undefined,
      }),
    });
    setFeedback("Status verifikasi insiden berhasil diperbarui.");
    await fetchAll();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Pengelolaan Data & Verifikasi Patroli</h1>
        <p className="text-sm text-emerald-100/65 mt-1">
          Kelola zona hutan konservasi, node kamera trap, serta verifikasi log anomali AI.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-emerald-900/60 pb-3">
        {[
          { key: "zones" as const, label: `Zona Hutan (${zones.length})` },
          { key: "nodes" as const, label: `Node Kamera (${nodes.length})` },
          { key: "detections" as const, label: `Log & Verifikasi AI (${detections.length})` },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              tab === item.key
                ? "bg-emerald-500 text-forest-950 font-semibold"
                : "bg-forest-900 text-emerald-200/80 hover:bg-forest-800"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-sm text-emerald-200">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-emerald-200/70">Memuat data...</div>
      ) : tab === "zones" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateZone}
            className="rounded-2xl border border-emerald-900/60 bg-forest-900/70 p-5 space-y-3.5 h-fit"
          >
            <h2 className="text-base font-semibold text-white">Tambah Zona Hutan</h2>
            <input
              required
              placeholder="Kode Blok (mis: BLK-E5)"
              value={zoneForm.code}
              onChange={(e) => setZoneForm({ ...zoneForm, code: e.target.value })}
              className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
            />
            <input
              required
              placeholder="Nama Kawasan Hutan"
              value={zoneForm.name}
              onChange={(e) => setZoneForm({ ...zoneForm, name: e.target.value })}
              className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                type="number"
                placeholder="Luas (Ha)"
                value={zoneForm.areaHa}
                onChange={(e) => setZoneForm({ ...zoneForm, areaHa: e.target.value })}
                className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
              />
              <input
                required
                type="number"
                placeholder="Karbon (ton/Ha)"
                value={zoneForm.carbonStockPerHa}
                onChange={(e) => setZoneForm({ ...zoneForm, carbonStockPerHa: e.target.value })}
                className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                type="number"
                step="any"
                placeholder="Latitude"
                value={zoneForm.latitude}
                onChange={(e) => setZoneForm({ ...zoneForm, latitude: e.target.value })}
                className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
              />
              <input
                required
                type="number"
                step="any"
                placeholder="Longitude"
                value={zoneForm.longitude}
                onChange={(e) => setZoneForm({ ...zoneForm, longitude: e.target.value })}
                className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <select
              value={zoneForm.riskLevel}
              onChange={(e) => setZoneForm({ ...zoneForm, riskLevel: e.target.value as RiskLevel })}
              className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
            >
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
            <textarea
              placeholder="Deskripsi singkat kawasan"
              value={zoneForm.description}
              onChange={(e) => setZoneForm({ ...zoneForm, description: e.target.value })}
              rows={2}
              className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-forest-950 hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              Simpan Zona
            </button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            {zones.map((z) => (
              <div
                key={z.id}
                className="rounded-2xl border border-emerald-900/60 bg-forest-900/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-emerald-400">{z.code}</span>
                    <h3 className="font-semibold text-white">{z.name}</h3>
                    <RiskBadge level={z.riskLevel} />
                  </div>
                  <p className="text-xs text-emerald-100/70">{z.description ?? "-"}</p>
                  <p className="text-xs text-emerald-300/75">
                    Luas: {z.areaHa} Ha • Stok Karbon: {z.carbonStockPerHa} ton/Ha • Koordinat:{" "}
                    {z.latitude}, {z.longitude}
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteZone(z.id)}
                  className="self-start sm:self-center rounded-lg border border-rose-500/30 p-2 text-rose-300 hover:bg-rose-500/15"
                  title="Hapus Zona"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : tab === "nodes" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateNode}
            className="rounded-2xl border border-emerald-900/60 bg-forest-900/70 p-5 space-y-3.5 h-fit"
          >
            <h2 className="text-base font-semibold text-white">Tambah Node Kamera Trap</h2>
            <input
              required
              placeholder="Kode Node (mis: CAM-06)"
              value={nodeForm.nodeCode}
              onChange={(e) => setNodeForm({ ...nodeForm, nodeCode: e.target.value })}
              className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
            />
            <select
              required
              value={nodeForm.zoneId}
              onChange={(e) => setNodeForm({ ...nodeForm, zoneId: e.target.value })}
              className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
            >
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.code} — {z.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                min={0}
                max={100}
                placeholder="Baterai (%)"
                value={nodeForm.batteryPct}
                onChange={(e) => setNodeForm({ ...nodeForm, batteryPct: e.target.value })}
                className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
              />
              <input
                type="number"
                step="0.1"
                placeholder="Panel Surya (W)"
                value={nodeForm.solarInputW}
                onChange={(e) => setNodeForm({ ...nodeForm, solarInputW: e.target.value })}
                className="w-full rounded-xl border border-emerald-800 bg-forest-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-forest-950 hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              Simpan Node
            </button>
          </form>

          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3.5 h-fit">
            {nodes.map((node) => (
              <div
                key={node.id}
                className="rounded-2xl border border-emerald-900/60 bg-forest-900/70 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-white">{node.nodeCode}</p>
                    <p className="text-xs text-emerald-300/75">{node.zone?.name}</p>
                  </div>
                  <button
                    onClick={() => handleDeleteNode(node.id)}
                    className="rounded-lg border border-rose-500/30 p-1.5 text-rose-300 hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs text-emerald-100/75">
                  <span>Baterai: {node.batteryPct}%</span>
                  <span>Solar: {node.solarInputW} W</span>
                </div>

                <button
                  onClick={() => handleToggleNodeMode(node)}
                  className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    node.powerMode === "ECO_SLEEP"
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  Mode: {node.powerMode} (Klik untuk ubah)
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {detections.map((ev) => (
            <div
              key={ev.id}
              className="rounded-2xl border border-emerald-900/60 bg-forest-900/70 p-4 flex flex-col md:flex-row gap-4 justify-between"
            >
              <div className="flex gap-4">
                {ev.thumbnailBase64 ? (
                  <img
                    src={ev.thumbnailBase64}
                    alt="Thumbnail bukti"
                    className="h-20 w-24 rounded-xl object-cover border border-emerald-800 shrink-0"
                  />
                ) : (
                  <div className="h-20 w-24 rounded-xl border border-emerald-900 bg-forest-950 flex items-center justify-center text-[10px] text-center text-emerald-400/70 px-2 shrink-0">
                    {ev.actionStatus === "FILTERED_AT_EDGE"
                      ? "Foto Aman (Tidak Diunggah)"
                      : "Tanpa Thumbnail"}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-white">
                      {formatClassName(ev.predictedClass)}
                    </span>
                    <RiskBadge level={ev.riskLevel} />
                    <ActionStatusBadge status={ev.actionStatus} />
                  </div>
                  <p className="text-xs text-emerald-100/75">{ev.recommendation}</p>
                  <p className="text-[11px] text-emerald-300/70">
                    {ev.node?.nodeCode} • {ev.node?.zone.name} • Keyakinan{" "}
                    {Math.round(ev.confidence * 100)}% • Raw {formatBytes(ev.rawImageBytes)} →
                    Kirim {formatBytes(ev.transmittedBytes)} ({ev.co2SavedGrams} g CO₂e dihemat)
                  </p>
                  {ev.patrolNotes && (
                    <p className="text-xs text-sky-300">Catatan petugas: {ev.patrolNotes}</p>
                  )}
                </div>
              </div>

              {ev.actionStatus !== "FILTERED_AT_EDGE" && (
                <div className="flex flex-col gap-2 md:w-72 shrink-0">
                  <input
                    type="text"
                    placeholder="Catatan verifikasi petugas..."
                    value={notesMap[ev.id] ?? ev.patrolNotes ?? ""}
                    onChange={(e) => setNotesMap({ ...notesMap, [ev.id]: e.target.value })}
                    className="rounded-lg border border-emerald-800 bg-forest-950 px-2.5 py-1.5 text-xs text-white"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => handleVerifyDetection(ev.id, "CONFIRMED_ILLEGAL")}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 border border-rose-500/40 px-2.5 py-1 text-[11px] text-rose-200 hover:bg-rose-500/30"
                    >
                      <Check className="h-3 w-3" /> Ilegal
                    </button>
                    <button
                      onClick={() => handleVerifyDetection(ev.id, "LEGAL_ACTIVITY")}
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 border border-sky-500/40 px-2.5 py-1 text-[11px] text-sky-200 hover:bg-sky-500/30"
                    >
                      Legal
                    </button>
                    <button
                      onClick={() => handleVerifyDetection(ev.id, "FALSE_ALARM")}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-500/20 border border-slate-500/40 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-500/30"
                    >
                      False Alarm
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
