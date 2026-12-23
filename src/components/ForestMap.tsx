"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import type { ForestZoneDTO, RiskLevel } from "@/lib/types";

const RISK_HEX: Record<RiskLevel, string> = {
  LOW: "#10b981",
  MEDIUM: "#f59e0b",
  HIGH: "#f97316",
  CRITICAL: "#f43f5e",
};

interface ForestMapProps {
  zones: ForestZoneDTO[];
}

export default function ForestMap({ zones }: ForestMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [-1.9, 109.5],
      zoom: 5,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = markersLayer;

    const rafId = requestAnimationFrame(() => {
      map.invalidateSize();
    });

    return () => {
      cancelAnimationFrame(rafId);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();

    if (zones.length === 0) return;

    const bounds = L.latLngBounds([]);
    for (const zone of zones) {
      const color = RISK_HEX[zone.riskLevel] ?? "#10b981";
      const marker = L.circleMarker([zone.latitude, zone.longitude], {
        radius: zone.riskLevel === "CRITICAL" ? 13 : 10,
        color,
        fillColor: color,
        fillOpacity: 0.55,
        weight: 2.5,
      }).addTo(markersLayer);

      marker.bindPopup(
        `<div style="min-width:190px;color:#0f172a">
          <strong>${zone.code} — ${zone.name}</strong><br/>
          Status Risiko: <b>${zone.riskLevel}</b><br/>
          Luas: ${zone.areaHa} Ha<br/>
          Stok Karbon: ${(zone.areaHa * zone.carbonStockPerHa).toLocaleString("id-ID")} ton CO₂e<br/>
          Node Kamera: ${zone._count?.nodes ?? 0} unit
        </div>`
      );

      bounds.extend([zone.latitude, zone.longitude]);
    }

    if (bounds.isValid()) {
      map.invalidateSize();
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 7 });
    }
  }, [zones]);

  return (
    <div
      ref={containerRef}
      className="h-[320px] w-full rounded-xl overflow-hidden border border-emerald-900/70"
    />
  );
}
