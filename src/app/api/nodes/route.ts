import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { getSupabaseClient, mapNodeRow, type CameraNodeRow } from "@/lib/supabase";

export async function GET() {
  const { errorResponse } = await requireAdminSession();
  if (errorResponse) return errorResponse;

  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("camera_nodes")
      .select("*, zone:forest_zones(id, code, name)")
      .order("node_code", { ascending: true });

    if (error) throw error;
    return NextResponse.json(((data ?? []) as unknown as CameraNodeRow[]).map(mapNodeRow));
  } catch (error) {
    console.error("GET /api/nodes error:", error);
    return NextResponse.json({ error: "Gagal mengambil data node kamera" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { errorResponse } = await requireAdminSession();
  if (errorResponse) return errorResponse;

  try {
    const supabase = getSupabaseClient();
    const body = await request.json();
    const { nodeCode, zoneId, powerMode, batteryPct, solarInputW, status } = body;

    if (!nodeCode || !zoneId) {
      return NextResponse.json({ error: "Kode node dan zona wajib diisi" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("camera_nodes")
      .insert({
        node_code: String(nodeCode).trim().toUpperCase(),
        zone_id: String(zoneId),
        power_mode: powerMode ?? "ECO_SLEEP",
        battery_pct: Number(batteryPct ?? 95),
        solar_input_w: Number(solarInputW ?? 4.5),
        status: status ?? "ONLINE",
      })
      .select("*, zone:forest_zones(id, code, name)")
      .single();

    if (error) throw error;
    return NextResponse.json(mapNodeRow(data as unknown as CameraNodeRow), { status: 201 });
  } catch (error) {
    console.error("POST /api/nodes error:", error);
    return NextResponse.json({ error: "Gagal menambah node kamera" }, { status: 400 });
  }
}
