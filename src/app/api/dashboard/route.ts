import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { calculateTransferCo2Grams } from "@/lib/green-metrics";
import {
  getSupabaseClient,
  mapDetectionRow,
  mapNodeRow,
  mapZoneRow,
  type CameraNodeRow,
  type DetectionEventRow,
  type ForestZoneRow,
} from "@/lib/supabase";

export async function GET() {
  const { errorResponse } = await requireAdminSession();
  if (errorResponse) return errorResponse;

  try {
    const supabase = getSupabaseClient();

    const [zonesRes, nodesRes, detectionsRes] = await Promise.all([
      supabase.from("forest_zones").select("*, camera_nodes(id)").order("code", { ascending: true }),
      supabase
        .from("camera_nodes")
        .select("*, zone:forest_zones(id, code, name)")
        .order("node_code", { ascending: true }),
      supabase
        .from("detection_events")
        .select(
          "*, node:camera_nodes(id, node_code, zone:forest_zones(id, code, name, area_ha, carbon_stock_per_ha))"
        )
        .order("created_at", { ascending: false })
        .limit(150),
    ]);

    if (zonesRes.error) throw zonesRes.error;
    if (nodesRes.error) throw nodesRes.error;
    if (detectionsRes.error) throw detectionsRes.error;

    const zones = ((zonesRes.data ?? []) as unknown as ForestZoneRow[]).map(mapZoneRow);
    const nodes = ((nodesRes.data ?? []) as unknown as CameraNodeRow[]).map(mapNodeRow);
    const detections = ((detectionsRes.data ?? []) as unknown as DetectionEventRow[]).map(
      mapDetectionRow
    );

    const totalRawBytes = detections.reduce((acc, d) => acc + d.rawImageBytes, 0);
    const totalTransmittedBytes = detections.reduce((acc, d) => acc + d.transmittedBytes, 0);
    const totalSavedBytes = Math.max(0, totalRawBytes - totalTransmittedBytes);
    const bandwidthSavedPct =
      totalRawBytes > 0 ? Number(((totalSavedBytes / totalRawBytes) * 100).toFixed(2)) : 0;

    const totalCo2SavedGrams = Number(
      detections.reduce((acc, d) => acc + d.co2SavedGrams, 0).toFixed(4)
    );
    const baselineCloudCo2Grams = calculateTransferCo2Grams(totalRawBytes, true);
    const actualEdgeCo2Grams = calculateTransferCo2Grams(totalTransmittedBytes, true);

    const avgInferenceMs =
      detections.length > 0
        ? Number(
            (
              detections.reduce((acc, d) => acc + d.inferenceTimeMs, 0) / detections.length
            ).toFixed(2)
          )
        : 0;

    const ecoSleepNodes = nodes.filter((n) => n.powerMode === "ECO_SLEEP").length;
    const criticalAlerts = detections.filter(
      (d) =>
        (d.riskLevel === "CRITICAL" || d.riskLevel === "HIGH") &&
        d.actionStatus !== "FALSE_ALARM" &&
        d.actionStatus !== "FILTERED_AT_EDGE"
    ).length;

    const filteredAtEdgeCount = detections.filter(
      (d) => d.actionStatus === "FILTERED_AT_EDGE"
    ).length;

    const totalProtectedCarbonTon = Number(
      zones.reduce((acc, z) => acc + z.areaHa * z.carbonStockPerHa, 0).toFixed(0)
    );

    const classMap = new Map<string, number>();
    for (const d of detections) {
      classMap.set(d.predictedClass, (classMap.get(d.predictedClass) ?? 0) + 1);
    }
    const classDistribution = Array.from(classMap.entries()).map(([name, count]) => ({
      name,
      count,
    }));

    const hourlyMap = new Map<string, { hour: string; threats: number; normalFiltered: number }>();
    for (let h = 0; h < 24; h += 3) {
      const label = `${String(h).padStart(2, "0")}:00`;
      hourlyMap.set(label, { hour: label, threats: 0, normalFiltered: 0 });
    }
    for (const d of detections) {
      const bucketHour = Math.floor(new Date(d.createdAt).getHours() / 3) * 3;
      const label = `${String(bucketHour).padStart(2, "0")}:00`;
      const entry = hourlyMap.get(label);
      if (entry) {
        if (d.actionStatus === "FILTERED_AT_EDGE") {
          entry.normalFiltered += 1;
        } else {
          entry.threats += 1;
        }
      }
    }

    return NextResponse.json({
      summary: {
        totalZones: zones.length,
        totalNodes: nodes.length,
        ecoSleepNodes,
        activeTriggerNodes: nodes.length - ecoSleepNodes,
        totalDetections: detections.length,
        criticalAlerts,
        filteredAtEdgeCount,
        totalRawBytes,
        totalTransmittedBytes,
        totalSavedBytes,
        bandwidthSavedPct,
        totalCo2SavedGrams,
        baselineCloudCo2Grams,
        actualEdgeCo2Grams,
        avgInferenceMs,
        totalProtectedCarbonTon,
      },
      zones,
      nodes,
      recentAlerts: detections.slice(0, 12),
      charts: {
        classDistribution,
        hourlyTrend: Array.from(hourlyMap.values()),
        bandwidthComparison: [
          {
            name: "Cloud Streaming (Tanpa Filter)",
            mb: Number((totalRawBytes / (1024 * 1024)).toFixed(2)),
          },
          {
            name: "ForestPulse (Edge AI + Kompresi)",
            mb: Number((totalTransmittedBytes / (1024 * 1024)).toFixed(2)),
          },
        ],
      },
    });
  } catch (error) {
    console.error("GET /api/dashboard error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data dashboard. Periksa koneksi Supabase." },
      { status: 500 }
    );
  }
}
