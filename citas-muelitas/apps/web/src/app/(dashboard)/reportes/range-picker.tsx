"use client";

import { useRouter, usePathname } from "next/navigation";
import { useState } from "react";
import { Calendar } from "lucide-react";
import { cn } from "@/lib/utils";

const PRESETS = [
  { id: "hoy", label: "Hoy" },
  { id: "7dias", label: "Últimos 7 días" },
  { id: "mes", label: "Este mes" },
  { id: "año", label: "Este año" },
  { id: "custom", label: "Personalizado" },
] as const;

export function RangePicker({
  preset,
  from,
  to,
  groupBy,
}: {
  preset: string;
  from: string;
  to: string;
  groupBy: "day" | "month";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [customFrom, setCustomFrom] = useState(from);
  const [customTo, setCustomTo] = useState(to);
  const [customGroupBy, setCustomGroupBy] = useState<"day" | "month">(groupBy);

  const applyPreset = (id: string) => {
    if (id === "custom") {
      const qs = new URLSearchParams({
        preset: "custom",
        from: customFrom,
        to: customTo,
        groupBy: customGroupBy,
      });
      router.push(`${pathname}?${qs.toString()}`);
    } else {
      router.push(`${pathname}?preset=${id}`);
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="h-4 w-4" />
          <span>Rango de análisis</span>
        </div>
        <div className="inline-flex rounded-md border border-border p-1 text-[13px]">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className={cn(
                "rounded px-3 py-1 transition-colors",
                preset === p.id
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {preset === "custom" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Desde
            </label>
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Hasta
            </label>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Agrupar
            </label>
            <select
              value={customGroupBy}
              onChange={(e) => setCustomGroupBy(e.target.value as "day" | "month")}
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="day">Por día</option>
              <option value="month">Por mes</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => applyPreset("custom")}
            className="mt-6 h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Aplicar
          </button>
        </div>
      )}
    </section>
  );
}
