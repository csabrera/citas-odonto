"use client";

import type { TopServiceDto } from "@muelitas/shared-types";
import { Money } from "@/components/ui/numeric";

export function TopServicesChart({ items }: { items: TopServiceDto[] }) {
  const max = Math.max(...items.map((i) => Number(i.amount)), 1);

  return (
    <ul className="space-y-3">
      {items.map((it, idx) => {
        const width = (Number(it.amount) / max) * 100;
        return (
          <li key={(it.serviceId ?? it.name) + idx}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="flex items-center gap-2 truncate">
                <span className="num w-5 text-right text-xs text-muted-foreground">
                  {idx + 1}
                </span>
                <span className="truncate">{it.name}</span>
              </span>
              <Money value={it.amount} strong />
            </div>
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-primary transition-all"
                style={{ width: `${width}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              <span className="num">{it.quantity}</span> unidad(es) · en{" "}
              <span className="num">{it.invoiceCount}</span> comprobante(s)
            </p>
          </li>
        );
      })}
    </ul>
  );
}
