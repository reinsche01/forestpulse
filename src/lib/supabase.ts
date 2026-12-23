import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  ActionStatus,
  CameraNodeDTO,
  DetectionEventDTO,
  ForestZoneDTO,
  NodeStatus,
  PowerMode,
  RiskLevel,
} from "./types";

let cachedClient: SupabaseClient | null = null;

/**
 * Returns a server-side Supabase client configured via environment variables.
 */
export function getSupabaseClient(): SupabaseClient {
  if (cachedClient) return cachedClient;

  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY (atau SUPABASE_ANON_KEY) belum diatur di .env."
    );
  }

  cachedClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedClient;
}

export interface ForestZoneRow {
  id: string;
  code: string;
  name: string;
  area_ha: number;
  carbon_stock_per_ha: number;
  latitude: number;
  longitude: number;
  risk_level: RiskLevel;
  description: string | null;
  camera_nodes?: { id: string }[];
}

export interface CameraNodeRow {
  id: string;
  node_code: string;
  zone_id: string;
  power_mode: PowerMode;
  battery_pct: number;
  solar_input_w: number;
  status: NodeStatus;
  last_active_at: string;
  zone?: { id: string; code: string; name: string } | null;
}

export interface DetectionEventRow {
  id: string;
  node_id: string;
  predicted_class: string;
  confidence: number;
  risk_level: RiskLevel;
  action_status: ActionStatus;
  recommendation: string;
  raw_image_bytes: number;
  transmitted_bytes: number;
  inference_time_ms: number;
  co2_saved_grams: number;
  thumbnail_base64: string | null;
  patrol_notes: string | null;
  created_at: string;
  node?: {
    id: string;
    node_code: string;
    zone: {
      id: string;
      code: string;
      name: string;
      area_ha: number;
      carbon_stock_per_ha: number;
    };
  } | null;
}

export function mapZoneRow(row: ForestZoneRow): ForestZoneDTO {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    areaHa: row.area_ha,
    carbonStockPerHa: row.carbon_stock_per_ha,
    latitude: row.latitude,
    longitude: row.longitude,
    riskLevel: row.risk_level,
    description: row.description,
    ...(row.camera_nodes ? { _count: { nodes: row.camera_nodes.length } } : {}),
  };
}

export function mapNodeRow(row: CameraNodeRow): CameraNodeDTO {
  return {
    id: row.id,
    nodeCode: row.node_code,
    zoneId: row.zone_id,
    ...(row.zone ? { zone: row.zone } : {}),
    powerMode: row.power_mode,
    batteryPct: row.battery_pct,
    solarInputW: row.solar_input_w,
    status: row.status,
    lastActiveAt: row.last_active_at,
  };
}

export function mapDetectionRow(row: DetectionEventRow): DetectionEventDTO {
  return {
    id: row.id,
    nodeId: row.node_id,
    ...(row.node
      ? {
          node: {
            id: row.node.id,
            nodeCode: row.node.node_code,
            zone: {
              id: row.node.zone.id,
              code: row.node.zone.code,
              name: row.node.zone.name,
              areaHa: row.node.zone.area_ha,
              carbonStockPerHa: row.node.zone.carbon_stock_per_ha,
            },
          },
        }
      : {}),
    predictedClass: row.predicted_class,
    confidence: row.confidence,
    riskLevel: row.risk_level,
    actionStatus: row.action_status,
    recommendation: row.recommendation,
    rawImageBytes: row.raw_image_bytes,
    transmittedBytes: row.transmitted_bytes,
    inferenceTimeMs: row.inference_time_ms,
    co2SavedGrams: row.co2_saved_grams,
    thumbnailBase64: row.thumbnail_base64,
    patrolNotes: row.patrol_notes,
    createdAt: row.created_at,
  };
}
