export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type PowerMode = "ECO_SLEEP" | "ACTIVE_TRIGGER";
export type NodeStatus = "ONLINE" | "MAINTENANCE";
export type ActionStatus =
  | "FILTERED_AT_EDGE"
  | "PENDING_REVIEW"
  | "CONFIRMED_ILLEGAL"
  | "LEGAL_ACTIVITY"
  | "FALSE_ALARM";

export interface ForestZoneDTO {
  id: string;
  code: string;
  name: string;
  areaHa: number;
  carbonStockPerHa: number;
  latitude: number;
  longitude: number;
  riskLevel: RiskLevel;
  description: string | null;
  _count?: { nodes: number };
}

export interface CameraNodeDTO {
  id: string;
  nodeCode: string;
  zoneId: string;
  zone?: { id: string; code: string; name: string };
  powerMode: PowerMode;
  batteryPct: number;
  solarInputW: number;
  status: NodeStatus;
  lastActiveAt: string;
}

export interface DetectionEventDTO {
  id: string;
  nodeId: string;
  node?: {
    id: string;
    nodeCode: string;
    zone: { id: string; code: string; name: string; areaHa: number; carbonStockPerHa: number };
  };
  predictedClass: string;
  confidence: number;
  riskLevel: RiskLevel;
  actionStatus: ActionStatus;
  recommendation: string;
  rawImageBytes: number;
  transmittedBytes: number;
  inferenceTimeMs: number;
  co2SavedGrams: number;
  thumbnailBase64: string | null;
  patrolNotes: string | null;
  createdAt: string;
}
