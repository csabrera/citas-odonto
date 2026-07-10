"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { RevenueSeriesDto } from "@muelitas/shared-types";

export function RevenueChart({ series }: { series: RevenueSeriesDto }) {
  const data = series.points.map((p) => ({
    bucket: formatBucket(p.bucket, series.groupBy),
    Emitido: Number(p.emitido),
    Cobrado: Number(p.cobrado),
  }));

  if (data.length === 0) {
    return (
      <div className="grid h-72 place-items-center text-sm text-muted-foreground">
        Sin datos en el rango seleccionado.
      </div>
    );
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: -8 }}>
          <defs>
            <linearGradient id="emitidoGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
              <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="cobradoGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--success))" stopOpacity={0.35} />
              <stop offset="100%" stopColor="hsl(var(--success))" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="hsl(var(--border))"
            strokeDasharray="4 4"
          />
          <XAxis
            dataKey="bucket"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
            tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v))}
            width={44}
          />
          <Tooltip
            cursor={{ stroke: "hsl(var(--border))", strokeWidth: 1 }}
            contentStyle={{
              background: "hsl(var(--card))",
              border: "1px solid hsl(var(--border))",
              borderRadius: 8,
              fontSize: 12,
              padding: "8px 12px",
            }}
            labelStyle={{
              color: "hsl(var(--muted-foreground))",
              fontSize: 11,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              marginBottom: 4,
            }}
            formatter={(value) => [`S/ ${formatMoney(Number(value))}`, ""]}
          />
          <Area
            type="monotone"
            dataKey="Emitido"
            stroke="hsl(var(--primary))"
            strokeWidth={2}
            fill="url(#emitidoGradient)"
          />
          <Area
            type="monotone"
            dataKey="Cobrado"
            stroke="hsl(var(--success))"
            strokeWidth={2}
            fill="url(#cobradoGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
      <div className="mt-2 flex items-center justify-center gap-4 text-[11px] text-muted-foreground">
        <LegendDot color="hsl(var(--primary))" label="Emitido" />
        <LegendDot color="hsl(var(--success))" label="Cobrado" />
      </div>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="inline-block h-2 w-2 rounded-full"
        style={{ background: color }}
      />
      {label}
    </span>
  );
}

function formatBucket(b: string, groupBy: "day" | "month"): string {
  if (groupBy === "month") {
    const [y, m] = b.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString("es-PE", {
      month: "short",
      year: "2-digit",
    });
  }
  const [y, m, d] = b.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
  });
}

function formatMoney(n: number): string {
  return n.toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
