"use client";

import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";

/**
 * Weight and body fat over time. `peso` is InBody weight; `casa` (optional) is weight the client logged
 * at home: same axis, dashed line with hollow dots, so both sources read as one weight trend.
 */
export function InbodyChart({ data }: { data: { d: string; peso: number | null; grasa: number | null; casa?: number | null }[] }) {
  const hasCasa = data.some((r) => r.casa != null);
  const hasGrasa = data.some((r) => r.grasa != null);
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data}>
        <CartesianGrid stroke="#245444" strokeDasharray="3 3" />
        <XAxis dataKey="d" stroke="#a9b49f" fontSize={11} />
        <YAxis yAxisId="kg" stroke="#a9b49f" fontSize={11} domain={["auto", "auto"]} />
        {hasGrasa && <YAxis yAxisId="pct" orientation="right" stroke="#a9b49f" fontSize={11} domain={["auto", "auto"]} />}
        <Tooltip contentStyle={{ background: "#174636", border: "1px solid #245444", borderRadius: 10, color: "#f3f1e8", fontSize: 12 }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line yAxisId="kg" type="monotone" dataKey="peso" name={hasCasa ? "Peso InBody (kg)" : "Peso (kg)"} stroke="#5ccb8a" strokeWidth={2.5} dot={{ r: 3.5 }} connectNulls />
        {hasCasa && (
          <Line yAxisId="kg" type="monotone" dataKey="casa" name="Peso en casa (kg)" stroke="#5ccb8a" strokeWidth={1.5} strokeDasharray="5 4"
            dot={{ r: 3, fill: "#10372b", strokeWidth: 1.5 }} connectNulls />
        )}
        {hasGrasa && <Line yAxisId="pct" type="monotone" dataKey="grasa" name="Grasa (%)" stroke="#e8c25a" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />}
      </LineChart>
    </ResponsiveContainer>
  );
}
