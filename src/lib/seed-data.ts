import { calculateCo2SavedGrams } from "./green-metrics";
import { assessForestRisk } from "./risk-engine";
import { getSupabaseClient } from "./supabase";

export async function seedForestPulseData(forceReset = false) {
  const supabase = getSupabaseClient();

  if (forceReset) {
    const { error: delDetErr } = await supabase
      .from("detection_events")
      .delete()
      .not("id", "is", null);
    if (delDetErr) throw delDetErr;

    const { error: delNodeErr } = await supabase
      .from("camera_nodes")
      .delete()
      .not("id", "is", null);
    if (delNodeErr) throw delNodeErr;

    const { error: delZoneErr } = await supabase
      .from("forest_zones")
      .delete()
      .not("id", "is", null);
    if (delZoneErr) throw delZoneErr;
  } else {
    const { count, error: countErr } = await supabase
      .from("forest_zones")
      .select("id", { count: "exact", head: true });
    if (countErr) throw countErr;
    if ((count ?? 0) > 0) {
      return { seeded: false, message: "Database sudah memiliki data." };
    }
  }

  const zonesData = [
    {
      code: "BLK-A1",
      name: "Blok Lindung Sebangau Utara",
      area_ha: 420,
      carbon_stock_per_ha: 215,
      latitude: -2.318,
      longitude: 113.892,
      risk_level: "CRITICAL",
      description:
        "Zona gambut primer dengan kepadatan kanopi tinggi dan akses sungai rawan pembalakan.",
    },
    {
      code: "BLK-B2",
      name: "Koridor Rimba Meratus Timur",
      area_ha: 310,
      carbon_stock_per_ha: 185,
      latitude: -2.412,
      longitude: 115.465,
      risk_level: "HIGH",
      description: "Jalur perbukitan berbatasan dengan jalan tanah bekas HPH.",
    },
    {
      code: "BLK-C3",
      name: "Zona Penyangga Tesso Nilo",
      area_ha: 275,
      carbon_stock_per_ha: 165,
      latitude: -0.175,
      longitude: 101.645,
      risk_level: "MEDIUM",
      description: "Area penyangga konservasi dengan patroli kamera trap tenaga surya.",
    },
    {
      code: "BLK-D4",
      name: "Cagar Alam Bukit Barisan",
      area_ha: 540,
      carbon_stock_per_ha: 230,
      latitude: -3.285,
      longitude: 102.521,
      risk_level: "LOW",
      description: "Kawasan hutan lindung inti dengan tutupan pohon rapat dan kondisi stabil.",
    },
  ];

  const { data: createdZones, error: zonesErr } = await supabase
    .from("forest_zones")
    .insert(zonesData)
    .select();
  if (zonesErr || !createdZones) throw zonesErr ?? new Error("Gagal membuat zona hutan");

  const zoneByCode = new Map(createdZones.map((z) => [z.code as string, z]));
  const zA1 = zoneByCode.get("BLK-A1")!;
  const zB2 = zoneByCode.get("BLK-B2")!;
  const zC3 = zoneByCode.get("BLK-C3")!;
  const zD4 = zoneByCode.get("BLK-D4")!;

  const nodesInput = [
    { nodeCode: "CAM-01", zone: zA1, powerMode: "ACTIVE_TRIGGER", batteryPct: 86, solarInputW: 4.8 },
    { nodeCode: "CAM-02", zone: zA1, powerMode: "ECO_SLEEP", batteryPct: 94, solarInputW: 5.1 },
    { nodeCode: "CAM-03", zone: zB2, powerMode: "ACTIVE_TRIGGER", batteryPct: 79, solarInputW: 3.9 },
    { nodeCode: "CAM-04", zone: zC3, powerMode: "ECO_SLEEP", batteryPct: 91, solarInputW: 4.4 },
    { nodeCode: "CAM-05", zone: zD4, powerMode: "ECO_SLEEP", batteryPct: 97, solarInputW: 5.4 },
  ];

  const { data: createdNodes, error: nodesErr } = await supabase
    .from("camera_nodes")
    .insert(
      nodesInput.map((n) => ({
        node_code: n.nodeCode,
        zone_id: n.zone.id,
        power_mode: n.powerMode,
        battery_pct: n.batteryPct,
        solar_input_w: n.solarInputW,
        status: "ONLINE",
      }))
    )
    .select();
  if (nodesErr || !createdNodes) throw nodesErr ?? new Error("Gagal membuat node kamera");

  const nodeByCode = new Map(createdNodes.map((n) => [n.node_code as string, n]));

  const now = Date.now();
  const sampleEvents = [
    { nodeIdx: 0, cls: "Tebangan_Kayu", conf: 0.93, rawBytes: 2_250_000, hoursAgo: 1, statusOverride: "PENDING_REVIEW" as const, notes: null },
    { nodeIdx: 2, cls: "Truk_Alat_Berat", conf: 0.89, rawBytes: 1_980_000, hoursAgo: 2, statusOverride: "CONFIRMED_ILLEGAL" as const, notes: "Tim patroli mencegat 1 unit truk tanpa izin angkut kayu." },
    { nodeIdx: 0, cls: "Truk_Alat_Berat", conf: 0.84, rawBytes: 2_100_000, hoursAgo: 5, statusOverride: "CONFIRMED_ILLEGAL" as const, notes: "Teridentifikasi ekskavator membuka jalur akses baru." },
    { nodeIdx: 3, cls: "Tebangan_Kayu", conf: 0.74, rawBytes: 1_750_000, hoursAgo: 8, statusOverride: "FALSE_ALARM" as const, notes: "Setelah dicek petugas, hanya dahan tua tumbang akibat angin kencang." },
    { nodeIdx: 2, cls: "Truk_Alat_Berat", conf: 0.81, rawBytes: 1_890_000, hoursAgo: 12, statusOverride: "LEGAL_ACTIVITY" as const, notes: "Kendaraan logistik perbaikan pos pantau resmi." },
    { nodeIdx: 1, cls: "Hutan_Normal", conf: 0.96, rawBytes: 2_050_000, hoursAgo: 1 },
    { nodeIdx: 1, cls: "Hutan_Normal", conf: 0.95, rawBytes: 1_920_000, hoursAgo: 3 },
    { nodeIdx: 3, cls: "Hutan_Normal", conf: 0.94, rawBytes: 2_140_000, hoursAgo: 4 },
    { nodeIdx: 4, cls: "Hutan_Normal", conf: 0.98, rawBytes: 2_310_000, hoursAgo: 6 },
    { nodeIdx: 4, cls: "Hutan_Normal", conf: 0.97, rawBytes: 1_860_000, hoursAgo: 9 },
    { nodeIdx: 3, cls: "Hutan_Normal", conf: 0.92, rawBytes: 2_020_000, hoursAgo: 11 },
    { nodeIdx: 4, cls: "Hutan_Normal", conf: 0.96, rawBytes: 1_950_000, hoursAgo: 14 },
    { nodeIdx: 1, cls: "Hutan_Normal", conf: 0.94, rawBytes: 2_190_000, hoursAgo: 17 },
    { nodeIdx: 4, cls: "Hutan_Normal", conf: 0.97, rawBytes: 1_880_000, hoursAgo: 20 },
  ];

  const eventRows = sampleEvents.map((ev) => {
    const nodeInput = nodesInput[ev.nodeIdx];
    const node = nodeByCode.get(nodeInput.nodeCode)!;
    const zone = nodeInput.zone;
    const createdAt = new Date(now - ev.hoursAgo * 3600 * 1000);
    const assessment = assessForestRisk({
      predictedClass: ev.cls,
      confidence: ev.conf,
      zoneName: zone.name,
      nodeCode: nodeInput.nodeCode,
      carbonStockPerHa: zone.carbon_stock_per_ha,
      eventHour: createdAt.getHours(),
    });

    const transmittedBytes = assessment.isThreat ? 19_400 : 240;
    const co2SavedGrams = calculateCo2SavedGrams(ev.rawBytes, transmittedBytes);

    return {
      node_id: node.id,
      predicted_class: ev.cls,
      confidence: ev.conf,
      risk_level: assessment.riskLevel,
      action_status: ev.statusOverride ?? assessment.actionStatus,
      recommendation: assessment.recommendation,
      raw_image_bytes: ev.rawBytes,
      transmitted_bytes: transmittedBytes,
      inference_time_ms: Number((34 + ((ev.nodeIdx * 7 + ev.hoursAgo) % 18)).toFixed(1)),
      co2_saved_grams: co2SavedGrams,
      patrol_notes: ev.notes ?? null,
      created_at: createdAt.toISOString(),
    };
  });

  const { error: eventsErr } = await supabase.from("detection_events").insert(eventRows);
  if (eventsErr) throw eventsErr;

  return { seeded: true, message: "Data demo ForestPulse berhasil dibuat." };
}
