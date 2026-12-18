"use client";

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line } from "recharts";

const C = { line: "#245444", muted: "#a9b49f", panel2: "#174636", ink: "#f3f1e8", sage: "#bfc3a6", blue: "#6ba8e8", green: "#5ccb8a" };
const tip = {
  contentStyle: { background: C.panel2, border: `1px solid ${C.line}`, borderRadius: 10, color: C.ink, fontSize: 12 },
  labelStyle: { color: C.muted },
};
const money = (v: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(v);

export function IncomeChart({ data }: { data: { m: string; v: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data}>
        <CartesianGrid stroke={C.line} strokeDasharray="3 3" />
        <XAxis dataKey="m" stroke={C.muted} fontSize={11} />
        <YAxis stroke={C.muted} fontSize={11} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
        <Tooltip {...tip} formatter={(v) => money(Number(v))} />
        <Bar dataKey="v" name="Ingresos" fill={C.sage} radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function LineSeries({ data, color = "blue", name }: { data: { d: string; v: number }[]; color?: "blue" | "green"; name: string }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <LineChart data={data}>
        <CartesianGrid stroke={C.line} strokeDasharray="3 3" />
        <XAxis dataKey="d" stroke={C.muted} fontSize={11} />
        <YAxis stroke={C.muted} fontSize={11} allowDecimals={false} />
        <Tooltip {...tip} />
        <Line type="monotone" dataKey="v" name={name} stroke={C[color]} strokeWidth={2.5} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
