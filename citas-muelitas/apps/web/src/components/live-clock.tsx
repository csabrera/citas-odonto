"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function LiveClock({ className }: { className?: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  const label = now
    ? `${now.toLocaleDateString("es-PE", { weekday: "short", day: "2-digit", month: "short" })} · ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
    : "—";
  return <p className={cn("capitalize", className)}>{label}</p>;
}
