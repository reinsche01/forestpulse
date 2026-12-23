import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { calculateCo2SavedGrams } from "@/lib/green-metrics";
import { assessForestRisk } from "@/lib/risk-engine";
import { getSupabaseClient, mapDetectionRow, type DetectionEventRow } from "@/lib/supabase";

const DETECTION_SELECT =
  "*, node:camera_nodes(id, node_code, zone:forest_zones(id, code, name, area_ha, carbon_stock_per_ha))";

export async function GET(request: Request) {
  const { errorResponse } = await requireAdminSession();
  if (errorResponse) return errorResponse;

  try {
    const supabase = getSupabaseClient();
    const { searchParams } = new URL(request.url);
    const predictedClass = searchParams.get("predictedClass");
    const actionStatus = searchParams.get("actionStatus");
    const zoneId = searchParams.get("zoneId");
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const limit = Math.min(200, Math.max(1, Number(searchParams.get("limit") ?? 100)));

    const selectQuery =
      zoneId && zoneId !== "ALL"
        ? "*, node:camera_nodes!inner(id, node_code, zone_id, zone:forest_zones(id, code, name, area_ha, carbon_stock_per_ha))"
        : DETECTION_SELECT;

    let query = supabase
      .from("detection_events")
      .select(selectQuery)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (predictedClass && predictedClass !== "ALL") {
      query = query.eq("predicted_class", predictedClass);
    }
    if (actionStatus && actionStatus !== "ALL") {
      query = query.eq("action_status", actionStatus);
    }
    if (zoneId && zoneId !== "ALL") {
      query = query.eq("node.zone_id", zoneId);
    }
    if (from) {
      query = query.gte("created_at", new Date(from).toISOString());
    }
    if (to) {
      query = query.lte("created_at", new Date(`${to}T23:59:59.999Z`).toISOString());
    }

    const { data, error } = await query;
    if (error) throw error;

    return NextResponse.json(((data ?? []) as unknown as DetectionEventRow[]).map(mapDetectionRow));
  } catch (error) {
    console.error("GET /api/detections error:", error);
    return NextResponse.json({ error: "Gagal mengambil riwayat deteksi" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { errorResponse } = await requireAdminSession();
  if (errorResponse) return errorResponse;

  try {
    const supabase = getSupabaseClient();
    const body = await request.json();
    const {
      nodeId,
      predictedClass,
      confidence,
      rawImageBytes,
      transmittedBytes,
      inferenceTimeMs,
      thumbnailBase64,
    } = body;

    if (!nodeId || !predictedClass || confidence == null) {
      return NextResponse.json({ error: "Data deteksi tidak lengkap" }, { status: 400 });
    }

    const { data: nodeData, error: nodeErr } = await supabase
      .from("camera_nodes")
      .select("id, node_code, zone_id, zone:forest_zones(id, name, carbon_stock_per_ha)")
      .eq("id", String(nodeId))
      .maybeSingle();

    if (nodeErr) throw nodeErr;
    if (!nodeData) {
      return NextResponse.json({ error: "Node kamera tidak ditemukan" }, { status: 404 });
    }

    const zoneInfo = (Array.isArray(nodeData.zone) ? nodeData.zone[0] : nodeData.zone) as {
      id: string;
      name: string;
      carbon_stock_per_ha: number;
    };

    const assessment = assessForestRisk({
      predictedClass: String(predictedClass),
      confidence: Number(confidence),
      zoneName: zoneInfo.name,
      nodeCode: nodeData.node_code as string,
      carbonStockPerHa: zoneInfo.carbon_stock_per_ha,
    });

    const rawBytes = Math.max(0, Number(rawImageBytes ?? 1_500_000));
    const txBytes = Math.max(0, Number(transmittedBytes ?? (assessment.isThreat ? 18_500 : 240)));
    const co2SavedGrams = calculateCo2SavedGrams(rawBytes, txBytes, true);

    const safeThumbnail =
      assessment.isThreat && typeof thumbnailBase64 === "string" && thumbnailBase64.length <= 150_000
        ? thumbnailBase64
        : null;

    const { data: created, error: createErr } = await supabase
      .from("detection_events")
      .insert({
        node_id: nodeData.id,
        predicted_class: String(predictedClass),
        confidence: Number(confidence),
        risk_level: assessment.riskLevel,
        action_status: assessment.actionStatus,
        recommendation: assessment.recommendation,
        raw_image_bytes: rawBytes,
        transmitted_bytes: txBytes,
        inference_time_ms: Number(inferenceTimeMs ?? 35),
        co2_saved_grams: co2SavedGrams,
        thumbnail_base64: safeThumbnail,
      })
      .select(DETECTION_SELECT)
      .single();

    if (createErr) throw createErr;

    const nowIso = new Date().toISOString();
    await supabase
      .from("camera_nodes")
      .update({
        power_mode: assessment.isThreat ? "ACTIVE_TRIGGER" : "ECO_SLEEP",
        last_active_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", nodeData.id);

    if (assessment.riskLevel === "CRITICAL" || assessment.riskLevel === "HIGH") {
      await supabase
        .from("forest_zones")
        .update({ risk_level: assessment.riskLevel, updated_at: nowIso })
        .eq("id", nodeData.zone_id);
    }

    return NextResponse.json(mapDetectionRow(created as unknown as DetectionEventRow), {
      status: 201,
    });
  } catch (error) {
    console.error("POST /api/detections error:", error);
    return NextResponse.json({ error: "Gagal menyimpan log deteksi" }, { status: 500 });
  }
}
