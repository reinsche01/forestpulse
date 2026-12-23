import type { ActionStatus, RiskLevel } from "./types";

export interface RiskAssessmentInput {
  predictedClass: string;
  confidence: number;
  zoneName: string;
  nodeCode: string;
  carbonStockPerHa: number;
  eventHour?: number;
}

export interface RiskAssessmentResult {
  riskLevel: RiskLevel;
  actionStatus: ActionStatus;
  recommendation: string;
  isThreat: boolean;
}

const THREAT_CLASSES = new Set(["Truk_Alat_Berat", "Tebangan_Kayu"]);

/**
 * Evaluates threat severity and generates actionable ranger recommendations
 * based on AI classification, confidence score, time of day, and zone carbon value.
 */
export function assessForestRisk(input: RiskAssessmentInput): RiskAssessmentResult {
  const hour = input.eventHour ?? new Date().getHours();
  const isNightWindow = hour >= 20 || hour <= 5;
  const isThreat = THREAT_CLASSES.has(input.predictedClass);

  if (!isThreat) {
    return {
      riskLevel: "LOW",
      actionStatus: "FILTERED_AT_EDGE",
      recommendation:
        "Kondisi hutan aman. Tidak ada aktivitas mencurigakan atau pembalakan yang terdeteksi di area ini.",
      isThreat: false,
    };
  }

  const highConfidence = input.confidence >= 0.78;
  const highCarbonZone = input.carbonStockPerHa >= 180;

  if (
    input.predictedClass === "Tebangan_Kayu" &&
    (highConfidence || isNightWindow || highCarbonZone)
  ) {
    return {
      riskLevel: "CRITICAL",
      actionStatus: "PENDING_REVIEW",
      recommendation: `KRITIS: Terindikasi penebangan/kayu tebangan pada ${input.zoneName} (Node ${input.nodeCode}${
        isNightWindow ? ", jam rawan malam" : ""
      }). Kerahkan tim patroli cepat dan verifikasi titik koordinat sekarang.`,
      isThreat: true,
    };
  }

  if (input.predictedClass === "Truk_Alat_Berat") {
    const riskLevel: RiskLevel = highConfidence || isNightWindow ? "CRITICAL" : "HIGH";
    return {
      riskLevel,
      actionStatus: "PENDING_REVIEW",
      recommendation: `${
        riskLevel === "CRITICAL" ? "KRITIS" : "TINGGI"
      }: Terdeteksi truk kayu/alat berat menuju ${input.zoneName} (Node ${
        input.nodeCode
      }). Lakukan pencegatan di pos akses jalan hutan terdekat.`,
      isThreat: true,
    };
  }

  return {
    riskLevel: "MEDIUM",
    actionStatus: "PENDING_REVIEW",
    recommendation: `WASPADA: Aktivitas mencurigakan (${input.predictedClass}) di ${input.zoneName} (Node ${input.nodeCode}). Jadwalkan pemeriksaan foto verifikasi oleh petugas.`,
    isThreat: true,
  };
}
