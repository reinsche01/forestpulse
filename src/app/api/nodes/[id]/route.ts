import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { getSupabaseClient, mapNodeRow, type CameraNodeRow } from "@/lib/supabase";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdminSession();
  if (errorResponse) return errorResponse;

  try {
    const supabase = getSupabaseClient();
    const { id } = await context.params;
    const body = await request.json();

    const nowIso = new Date().toISOString();
    const payload: Record<string, unknown> = {
      last_active_at: nowIso,
      updated_at: nowIso,
    };
    if (body.powerMode !== undefined) payload.power_mode = body.powerMode;
    if (body.batteryPct !== undefined) payload.battery_pct = Number(body.batteryPct);
    if (body.solarInputW !== undefined) payload.solar_input_w = Number(body.solarInputW);
    if (body.status !== undefined) payload.status = body.status;

    const { data, error } = await supabase
      .from("camera_nodes")
      .update(payload)
      .eq("id", id)
      .select("*, zone:forest_zones(id, code, name)")
      .single();

    if (error) throw error;
    return NextResponse.json(mapNodeRow(data as unknown as CameraNodeRow));
  } catch (error) {
    console.error("PATCH /api/nodes/[id] error:", error);
    return NextResponse.json({ error: "Gagal memperbarui node kamera" }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdminSession();
  if (errorResponse) return errorResponse;

  try {
    const supabase = getSupabaseClient();
    const { id } = await context.params;
    const { error } = await supabase.from("camera_nodes").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/nodes/[id] error:", error);
    return NextResponse.json({ error: "Gagal menghapus node kamera" }, { status: 400 });
  }
}
