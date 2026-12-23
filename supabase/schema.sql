CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS forest_zones (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  area_ha DOUBLE PRECISION NOT NULL,
  carbon_stock_per_ha DOUBLE PRECISION NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  risk_level TEXT NOT NULL DEFAULT 'LOW' CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS camera_nodes (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  node_code TEXT NOT NULL UNIQUE,
  zone_id TEXT NOT NULL REFERENCES forest_zones(id) ON DELETE CASCADE,
  power_mode TEXT NOT NULL DEFAULT 'ECO_SLEEP' CHECK (power_mode IN ('ECO_SLEEP', 'ACTIVE_TRIGGER')),
  battery_pct INTEGER NOT NULL DEFAULT 92,
  solar_input_w DOUBLE PRECISION NOT NULL DEFAULT 4.2,
  status TEXT NOT NULL DEFAULT 'ONLINE' CHECK (status IN ('ONLINE', 'MAINTENANCE')),
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS detection_events (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  node_id TEXT NOT NULL REFERENCES camera_nodes(id) ON DELETE CASCADE,
  predicted_class TEXT NOT NULL,
  confidence DOUBLE PRECISION NOT NULL,
  risk_level TEXT NOT NULL CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  action_status TEXT NOT NULL CHECK (action_status IN ('FILTERED_AT_EDGE', 'PENDING_REVIEW', 'CONFIRMED_ILLEGAL', 'LEGAL_ACTIVITY', 'FALSE_ALARM')),
  recommendation TEXT NOT NULL,
  raw_image_bytes INTEGER NOT NULL,
  transmitted_bytes INTEGER NOT NULL,
  inference_time_ms DOUBLE PRECISION NOT NULL,
  co2_saved_grams DOUBLE PRECISION NOT NULL,
  thumbnail_base64 TEXT,
  patrol_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_camera_nodes_zone_id ON camera_nodes(zone_id);
CREATE INDEX IF NOT EXISTS idx_detection_events_node_id ON detection_events(node_id);
CREATE INDEX IF NOT EXISTS idx_detection_events_created_at ON detection_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_detection_events_action_status ON detection_events(action_status);
CREATE INDEX IF NOT EXISTS idx_detection_events_predicted_class ON detection_events(predicted_class);
