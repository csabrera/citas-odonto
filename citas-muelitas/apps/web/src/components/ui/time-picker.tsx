"use client";

import * as React from "react";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface TimePickerProps {
  value: string;
  onChange: (hhmm: string) => void;
  disabled?: boolean;
  startHour?: number;
  endHour?: number;
  stepMinutes?: number;
  className?: string;
}

function generateSlots(startHour: number, endHour: number, step: number): string[] {
  const slots: string[] = [];
  for (let h = startHour; h <= endHour; h++) {
    for (let m = 0; m < 60; m += step) {
      if (h === endHour && m > 0) break;
      slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    }
  }
  return slots;
}

export function TimePicker({
  value,
  onChange,
  disabled,
  startHour = 7,
  endHour = 21,
  stepMinutes = 15,
  className,
}: TimePickerProps) {
  const slots = React.useMemo(
    () => generateSlots(startHour, endHour, stepMinutes),
    [startHour, endHour, stepMinutes]
  );

  return (
    <div className={cn("relative", className)}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="flex h-11 w-full appearance-none rounded-md border border-input bg-background/60 px-3 pr-9 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 tabular-nums"
      >
        {!slots.includes(value) && value && <option value={value}>{value}</option>}
        {slots.map((slot) => (
          <option key={slot} value={slot}>
            {slot}
          </option>
        ))}
      </select>
      <Clock className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}
