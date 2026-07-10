"use client";

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { PaymentMethodDistributionDto } from "@muelitas/shared-types";
import { Money } from "@/components/ui/numeric";

const COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--success))",
  "hsl(var(--warning))",
  "hsl(var(--brand))",
  "hsl(var(--destructive))",
];

export function PaymentMethodsChart({
  distribution,
}: {
  distribution: PaymentMethodDistributionDto;
}) {
  if (distribution.items.length === 0) {
    return (
      <div className="grid h-64 place-items-center text-sm text-muted-foreground">
        No hubo cobros en el rango.
      </div>
    );
  }

  const data = distribution.items.map((it) => ({
    name: it.name,
    value: Number(it.amount),
    percentage: it.percentage,
    count: it.count,
  }));

  return (
    <div className="space-y-4">
      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={48}
              outerRadius={80}
              paddingAngle={2}
              dataKey="value"
              stroke="hsl(var(--card))"
              strokeWidth={2}
            >
              {data.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                background: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: 8,
                fontSize: 12,
                padding: "8px 12px",
              }}
              formatter={(v) => [`S/ ${Number(v).toFixed(2)}`, ""]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="space-y-1.5 text-sm">
        {distribution.items.map((it, i) => (
          <li
            key={it.code}
            className="flex items-center justify-between border-b border-border/40 pb-1.5 last:border-b-0 last:pb-0"
          >
            <span className="flex items-center gap-2">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ background: COLORS[i % COLORS.length] }}
              />
              {it.name}
              <span className="text-xs text-muted-foreground">({it.count})</span>
            </span>
            <span className="flex items-baseline gap-2">
              <Money value={it.amount} />
              <span className="num w-10 text-right text-xs text-muted-foreground">
                {it.percentage.toFixed(0)}%
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
