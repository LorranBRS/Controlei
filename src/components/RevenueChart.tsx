"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MONTHS_SHORT } from "@/lib/dates";
import { formatBRL } from "@/lib/money";

export default function RevenueChart({ data }: { data: { month: number; income: number; expense: number }[] }) {
  const rows = data.map((d) => ({ name: MONTHS_SHORT[d.month - 1], Entradas: d.income, Saidas: d.expense }));
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <BarChart data={rows} margin={{ left: 0, right: 8, top: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis
            tickLine={false}
            axisLine={false}
            fontSize={11}
            width={56}
            tickFormatter={(v: number) => (v >= 100000 ? `${Math.round(v / 100000)}k` : `${v / 100}`)}
          />
          <Tooltip formatter={(v: number) => formatBRL(v)} cursor={{ fill: "#f1f5f9" }} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="Entradas" fill="#10b981" radius={[4, 4, 0, 0]} />
          <Bar dataKey="Saidas" fill="#f43f5e" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
