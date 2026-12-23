import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { seedForestPulseData } from "@/lib/seed-data";

export async function POST(request: Request) {
  const { errorResponse } = await requireAdminSession();
  if (errorResponse) return errorResponse;

  try {
    const body = (await request.json().catch(() => ({}))) as { reset?: boolean };
    const result = await seedForestPulseData(Boolean(body.reset));
    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/seed error:", error);
    return NextResponse.json(
      { error: "Gagal mengisi data awal. Pastikan SUPABASE_URL dan key sudah terhubung." },
      { status: 500 }
    );
  }
}
