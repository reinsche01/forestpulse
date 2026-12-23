import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { getSupabaseClient, mapZoneRow, type ForestZoneRow } from "@/lib/supabase";

export async function GET() {
  const { errorResponse } = await requireAdminSession();
  if (errorResponse) return errorResponse;

  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("forest_zones")
      .select("*, camera_nodes(id)")
      .order("code", { ascending: true });

    if (error) throw error;
    return NextResponse.json(((data ?? []) as unknown as ForestZoneRow[]).map(mapZoneRow));
  } catch (error) {
    console.error("GET /api/zones error:", error);
    return NextResponse.json({ error: "Gagal mengambil data zona hutan" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { errorResponse } = await requireAdminSession();
  if (errorResponse) return errorResponse;

  try {
    const supabase = getSupabaseClient();
    const body = await request.json();
    const { code, name, areaHa, carbonStockPerHa, latitude, longitude, riskLevel, description } =
      body;

    if (!code || !name || areaHa == null || carbonStockPerHa == null) {
      return NextResponse.json({ error: "Field wajib belum lengkap" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("forest_zones")
      .insert({
        code: String(code).trim().toUpperCase(),
        name: String(name).trim(),
        area_ha: Number(areaHa),
        carbon_stock_per_ha: Number(carbonStockPerHa),
        latitude: Number(latitude ?? -2.3),
        longitude: Number(longitude ?? 113.9),
        risk_level: riskLevel ?? "LOW",
        description: description ? String(description).trim() : null,
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(mapZoneRow(data as unknown as ForestZoneRow), { status: 201 });
  } catch (error) {
    console.error("POST /api/zones error:", error);
    return NextResponse.json(
      { error: "Gagal menambah zona hutan (pastikan kode unik)" },
      { status: 400 }
    );
  }
}
