"use client";

import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";

export function InbodyChart({ data }: { data: { d: string; peso: number | null; grasa: number | null }[] }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data}>
        <CartesianGrid stroke="#245444" strokeDasharray="3 3" />
        <XAxis dataKey="d" stroke="#a9b49f" fontSize={11} />
        <YAxis yAxisId="kg" stroke="#a9b49f" fontSize={11} domain={["auto", "auto"]} />
        <YAxis yAxisId="pct" orientation="right" stroke="#a9b49f" fontSize={11} domain={["auto", "auto"]} />
        <Tooltip contentStyle={{ background: "#174636", border: "1px solid #245444", borderRadius: 10, color: "#f3f1e8", fontSize: 12 }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line yAxisId="kg" type="monotone" dataKey="peso" name="Peso (kg)" stroke="#5ccb8a" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
        <Line yAxisId="pct" type="monotone" dataKey="grasa" name="Grasa (%)" stroke="#e8c25a" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
      </LineChart>
    </ResponsiveContainer>
  );
}
