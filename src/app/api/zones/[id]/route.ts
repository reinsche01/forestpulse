import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { getSupabaseClient, mapZoneRow, type ForestZoneRow } from "@/lib/supabase";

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

    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (body.name !== undefined) payload.name = String(body.name).trim();
    if (body.areaHa !== undefined) payload.area_ha = Number(body.areaHa);
    if (body.carbonStockPerHa !== undefined)
      payload.carbon_stock_per_ha = Number(body.carbonStockPerHa);
    if (body.latitude !== undefined) payload.latitude = Number(body.latitude);
    if (body.longitude !== undefined) payload.longitude = Number(body.longitude);
    if (body.riskLevel !== undefined) payload.risk_level = body.riskLevel;
    if (body.description !== undefined)
      payload.description = body.description ? String(body.description).trim() : null;

    const { data, error } = await supabase
      .from("forest_zones")
      .update(payload)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(mapZoneRow(data as unknown as ForestZoneRow));
  } catch (error) {
    console.error("PATCH /api/zones/[id] error:", error);
    return NextResponse.json({ error: "Gagal memperbarui zona hutan" }, { status: 400 });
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
    const { error } = await supabase.from("forest_zones").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/zones/[id] error:", error);
    return NextResponse.json({ error: "Gagal menghapus zona hutan" }, { status: 400 });
  }
}
