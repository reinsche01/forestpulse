import type { ActionStatus, RiskLevel } from "@/lib/types";

const RISK_STYLES: Record<RiskLevel, string> = {
  LOW: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  MEDIUM: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  HIGH: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  CRITICAL: "bg-rose-500/15 text-rose-300 border-rose-500/40",
};

const ACTION_LABELS: Record<ActionStatus, { label: string; style: string }> = {
  FILTERED_AT_EDGE: {
    label: "Disaring Otomatis",
    style: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  PENDING_REVIEW: {
    label: "Perlu Verifikasi",
    style: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  CONFIRMED_ILLEGAL: {
    label: "Pembalakan Ilegal",
    style: "bg-rose-500/15 text-rose-300 border-rose-500/40",
  },
  LEGAL_ACTIVITY: {
    label: "Aktivitas Legal",
    style: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
  FALSE_ALARM: {
    label: "False Alarm",
    style: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  },
};

const CLASS_LABELS: Record<string, string> = {
  Hutan_Normal: "Hutan Normal",
  Tebangan_Kayu: "Tebangan Kayu",
  Truk_Alat_Berat: "Truk / Alat Berat",
};

export function RiskBadge({ level }: { level: RiskLevel }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${RISK_STYLES[level]}`}
    >
      {level}
    </span>
  );
}

export function ActionStatusBadge({ status }: { status: ActionStatus }) {
  const item = ACTION_LABELS[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${item.style}`}
    >
      {item.label}
    </span>
  );
}

export function formatClassName(cls: string): string {
  return CLASS_LABELS[cls] ?? cls;
}
