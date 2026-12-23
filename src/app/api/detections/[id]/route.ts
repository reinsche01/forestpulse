import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { getSupabaseClient, mapDetectionRow, type DetectionEventRow } from "@/lib/supabase";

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

    const payload: Record<string, unknown> = {};
    if (body.actionStatus !== undefined) payload.action_status = body.actionStatus;
    if (body.patrolNotes !== undefined) {
      payload.patrol_notes = body.patrolNotes ? String(body.patrolNotes).trim() : null;
    }

    const { data, error } = await supabase
      .from("detection_events")
      .update(payload)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(mapDetectionRow(data as unknown as DetectionEventRow));
  } catch (error) {
    console.error("PATCH /api/detections/[id] error:", error);
    return NextResponse.json({ error: "Gagal memverifikasi insiden" }, { status: 400 });
  }
}
