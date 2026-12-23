"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatClassName } from "./StatusBadges";

interface DashboardChartsProps {
  classDistribution: { name: string; count: number }[];
  hourlyTrend: { hour: string; threats: number; normalFiltered: number }[];
}

const CLASS_COLORS: Record<string, string> = {
  Hutan_Normal: "#10b981",
  Tebangan_Kayu: "#f43f5e",
  Truk_Alat_Berat: "#f97316",
};

export function DashboardCharts({
  classDistribution,
  hourlyTrend,
}: DashboardChartsProps) {
  const formattedClass = classDistribution.map((item) => ({
    ...item,
    label: formatClassName(item.name),
    fill: CLASS_COLORS[item.name] ?? "#34d399",
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      {/* Hourly Trend */}
      <div className="lg:col-span-3 rounded-2xl border border-emerald-900/60 bg-forest-900/70 p-5">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-white">
            Tren Aktivitas & Penyaringan Foto (24 Jam)
          </h3>
          <p className="text-xs text-emerald-200/65 mt-0.5">
            Perbandingan ancaman terdeteksi vs foto aman yang disaring otomatis
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={hourlyTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#193529" />
              <XAxis dataKey="hour" stroke="#86efac" fontSize={12} />
              <YAxis stroke="#86efac" fontSize={12} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0a1712",
                  borderColor: "#193529",
                  color: "#ecfdf5",
                }}
              />
              <Legend />
              <Bar
                dataKey="normalFiltered"
                name="Aman (Disaring Otomatis)"
                fill="#10b981"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="threats"
                name="Ancaman Terdeteksi"
                fill="#f43f5e"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Class Distribution */}
      <div className="lg:col-span-2 rounded-2xl border border-emerald-900/60 bg-forest-900/70 p-5">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-white">Distribusi Klasifikasi AI</h3>
          <p className="text-xs text-emerald-200/65 mt-0.5">
            Hasil klasifikasi AI per kelas
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={formattedClass} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#193529" />
              <XAxis type="number" stroke="#86efac" fontSize={11} allowDecimals={false} />
              <YAxis type="category" dataKey="label" stroke="#a7f3d0" fontSize={11} width={115} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0a1712",
                  borderColor: "#193529",
                  color: "#ecfdf5",
                }}
              />
              <Bar dataKey="count" name="Jumlah" radius={[0, 4, 4, 0]}>
                {formattedClass.map((entry, idx) => (
                  <Cell key={`cell-${idx}`} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
