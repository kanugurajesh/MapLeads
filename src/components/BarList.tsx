"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/** Single-series horizontal bar chart: counts per category. One hue, no legend (title names the series). */
export function BarList({ title, data }: { title: string; data: { name: string; count: number }[] }) {
  const height = Math.max(120, data.length * 26 + 30);
  return (
    <div>
      <h3 className="text-xs font-semibold text-slate-600 mb-2">{title}</h3>
      {!data.length ? (
        <p className="text-xs text-slate-400 py-8 text-center">No data yet</p>
      ) : (
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 28, bottom: 0, left: 0 }} barCategoryGap={4}>
            <CartesianGrid horizontal={false} stroke="#eef0f3" />
            <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#52514e" }} axisLine={false} tickLine={false} />
            <YAxis
              type="category"
              dataKey="name"
              width={160}
              tick={{ fontSize: 11, fill: "#0b0b0b" }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: string) => (v.length > 24 ? v.slice(0, 23) + "…" : v)}
            />
            <Tooltip
              cursor={{ fill: "#f1f5f9" }}
              contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: "#e2e8f0" }}
              formatter={(v) => [v, "Leads"]}
            />
            <Bar dataKey="count" fill="#2a78d6" radius={[0, 4, 4, 0]} maxBarSize={16} label={{ position: "right", fontSize: 11, fill: "#52514e" }} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
