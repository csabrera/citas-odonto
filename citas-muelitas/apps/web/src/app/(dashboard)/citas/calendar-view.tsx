"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type {
  AppointmentStatus,
  AppointmentSummaryDto,
  BranchDto,
  DentistScheduleDto,
  ServiceSummaryDto,
  SpecialtyDto,
  UserSummaryDto,
} from "@muelitas/shared-types";
import {
  APPOINTMENT_STATUS_LABELS,
  localWeekdayFromDate,
  timeToMinutes,
} from "@muelitas/shared-types";
import { cn } from "@/lib/utils";
import { NewAppointmentButton } from "./appointment-dialogs";
import { EditAppointmentButton } from "./appointment-dialogs";
import { CheckInButton } from "./checkin-button";

const START_HOUR = 7;
const END_HOUR = 21;
const SLOT_MINUTES = 30;
const SLOT_HEIGHT = 40; // px per 30-min slot
const TOTAL_MINUTES = (END_HOUR - START_HOUR) * 60;
const TOTAL_HEIGHT = (TOTAL_MINUTES / SLOT_MINUTES) * SLOT_HEIGHT;

const statusStyle: Record<AppointmentStatus, string> = {
  SCHEDULED: "bg-sky-100 border-sky-400 text-sky-900 dark:bg-sky-500/20 dark:border-sky-500/60 dark:text-sky-100",
  CONFIRMED: "bg-emerald-100 border-emerald-400 text-emerald-900 dark:bg-emerald-500/20 dark:border-emerald-500/60 dark:text-emerald-100",
  IN_PROGRESS: "bg-amber-100 border-amber-400 text-amber-900 dark:bg-amber-500/20 dark:border-amber-500/60 dark:text-amber-100",
  COMPLETED: "bg-slate-200 border-slate-400 text-slate-800 dark:bg-slate-500/20 dark:border-slate-500/60 dark:text-slate-100",
  CANCELLED: "bg-rose-100 border-rose-400 text-rose-900 line-through dark:bg-rose-500/20 dark:border-rose-500/60 dark:text-rose-100",
  NO_SHOW: "bg-orange-100 border-orange-400 text-orange-900 dark:bg-orange-500/20 dark:border-orange-500/60 dark:text-orange-100",
};

interface Props {
  date: string; // YYYY-MM-DD
  appointments: AppointmentSummaryDto[];
  dentists: UserSummaryDto[];
  schedulesByDentist: Record<string, DentistScheduleDto[]>;
  branches: BranchDto[];
  services: ServiceSummaryDto[];
  specialties: SpecialtyDto[];
  currentUserId: string;
  currentRoleCode: string;
  canBook: boolean;
}

export function CalendarView({
  date,
  appointments,
  dentists,
  schedulesByDentist,
  branches,
  services,
  specialties,
  currentUserId,
  currentRoleCode,
  canBook,
}: Props) {
  const weekday = useMemo(() => {
    const [y, m, d] = date.split("-").map(Number);
    return localWeekdayFromDate(new Date(y, m - 1, d));
  }, [date]);

  const slots = useMemo(() => {
    const arr: string[] = [];
    for (let h = START_HOUR; h < END_HOUR; h++) {
      arr.push(`${String(h).padStart(2, "0")}:00`);
      arr.push(`${String(h).padStart(2, "0")}:30`);
    }
    return arr;
  }, []);

  const columnsForDentist = (dentistId: string) => {
    const own = appointments.filter((a) => a.dentist.id === dentistId);
    const schedules = (schedulesByDentist[dentistId] ?? []).filter(
      (s) => s.active && s.weekday === weekday
    );
    return { own, schedules };
  };

  return (
    <div className="space-y-3">
      <div className="text-sm text-muted-foreground">
        Mostrando {dentists.length} colaborador(es) · Franjas de atención pintadas en verde suave.
      </div>

      <div className="overflow-x-auto rounded-lg border border-border/60 bg-card">
        <div className="flex" style={{ minWidth: 80 + dentists.length * 220 }}>
          {/* Time gutter */}
          <div
            className="flex-shrink-0 border-r border-border/40"
            style={{ width: 80 }}
          >
            <div className="sticky top-0 z-10 h-10 border-b border-border/60 bg-card px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Hora
            </div>
            <div className="relative" style={{ height: TOTAL_HEIGHT }}>
              {slots.map((s, i) => (
                <div
                  key={s}
                  className={cn(
                    "absolute left-0 right-0 border-b text-xs tabular-nums text-muted-foreground px-3",
                    i % 2 === 0 ? "border-border/40" : "border-border/20",
                    "flex items-start pt-1"
                  )}
                  style={{ top: i * SLOT_HEIGHT, height: SLOT_HEIGHT }}
                >
                  {i % 2 === 0 ? s : ""}
                </div>
              ))}
            </div>
          </div>

          {dentists.length === 0 && (
            <div className="flex flex-1 items-center justify-center p-10 text-sm text-muted-foreground">
              No hay colaboradores. Agrega uno en{" "}
              <Link href="/configuracion/colaboradores" className="text-primary hover:underline">
                Colaboradores
              </Link>
              .
            </div>
          )}

          {dentists.map((d) => {
            const { own, schedules } = columnsForDentist(d.id);
            return (
              <DentistColumn
                key={d.id}
                dentist={d}
                appointments={own}
                schedules={schedules}
                slots={slots}
                date={date}
                branches={branches}
                services={services}
                specialties={specialties}
                allDentists={dentists}
                currentUserId={currentUserId}
                currentRoleCode={currentRoleCode}
                canBook={canBook}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

function DentistColumn({
  dentist,
  appointments,
  schedules,
  slots,
  date,
  branches,
  services,
  specialties,
  allDentists,
  currentUserId,
  currentRoleCode,
  canBook,
}: {
  dentist: UserSummaryDto;
  appointments: AppointmentSummaryDto[];
  schedules: DentistScheduleDto[];
  slots: string[];
  date: string;
  branches: BranchDto[];
  services: ServiceSummaryDto[];
  specialties: SpecialtyDto[];
  allDentists: UserSummaryDto[];
  currentUserId: string;
  currentRoleCode: string;
  canBook: boolean;
}) {
  const [prefill, setPrefill] = useState<{ time: string } | null>(null);

  const scheduleBands = schedules.map((s) => {
    const top =
      ((timeToMinutes(s.startTime) - START_HOUR * 60) / SLOT_MINUTES) * SLOT_HEIGHT;
    const height =
      ((timeToMinutes(s.endTime) - timeToMinutes(s.startTime)) / SLOT_MINUTES) *
      SLOT_HEIGHT;
    return { id: s.id, top, height, label: `${s.startTime}-${s.endTime}` };
  });

  const appointmentBlocks = appointments.map((a) => {
    const start = new Date(a.startsAt);
    const minutes = start.getHours() * 60 + start.getMinutes();
    const top = ((minutes - START_HOUR * 60) / SLOT_MINUTES) * SLOT_HEIGHT;
    const height = (a.durationMinutes / SLOT_MINUTES) * SLOT_HEIGHT;
    return { a, top, height };
  });

  return (
    <div className="flex-shrink-0 border-r border-border/40" style={{ width: 220 }}>
      <div className="sticky top-0 z-10 h-10 border-b border-border/60 bg-card px-3 py-2 text-sm font-semibold">
        {dentist.firstName} {dentist.lastNamePaternal}
        {dentist.specialties.length > 0 && (
          <p className="text-[10px] font-normal text-muted-foreground truncate">
            {dentist.specialties.map((s) => s.code).join(" · ")}
          </p>
        )}
      </div>
      <div className="relative bg-background/40" style={{ height: TOTAL_HEIGHT }}>
        {/* Schedule bands */}
        {scheduleBands.map((b) => (
          <div
            key={b.id}
            className="absolute left-0 right-0 border-l-2 border-emerald-400/60 bg-emerald-500/5 dark:bg-emerald-500/10"
            style={{ top: b.top, height: b.height }}
            title={`Horario ${b.label}`}
          />
        ))}

        {/* Slot lines */}
        {slots.map((_, i) => (
          <div
            key={i}
            className={cn(
              "absolute left-0 right-0 border-b",
              i % 2 === 0 ? "border-border/40" : "border-border/15"
            )}
            style={{ top: i * SLOT_HEIGHT, height: SLOT_HEIGHT }}
          />
        ))}

        {/* Empty slot click targets (only if bookable) */}
        {canBook &&
          slots.map((s, i) => (
            <button
              key={s}
              type="button"
              onClick={() => setPrefill({ time: s })}
              className="absolute left-0 right-0 z-[5] transition-colors hover:bg-primary/5"
              style={{ top: i * SLOT_HEIGHT, height: SLOT_HEIGHT }}
              aria-label={`Reservar a las ${s}`}
            />
          ))}

        {/* Appointment blocks */}
        {appointmentBlocks.map(({ a, top, height }) => (
          <div
            key={a.id}
            className={cn(
              "absolute left-1 right-1 z-10 rounded-md border p-1.5 text-[11px] leading-tight overflow-hidden shadow-sm",
              statusStyle[a.status]
            )}
            style={{ top, height: Math.max(height, 30) }}
          >
            <p className="font-medium truncate">
              {new Date(a.startsAt).toLocaleTimeString("es-PE", {
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              · {a.patient.firstName} {a.patient.lastNamePaternal}
            </p>
            {a.service && (
              <p className="truncate text-[10px] opacity-80">{a.service.name}</p>
            )}
            <p className="truncate text-[10px] opacity-70">
              {APPOINTMENT_STATUS_LABELS[a.status]}
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              <CheckInButton
                appointment={a}
                currentRoleCode={currentRoleCode}
                variant="ghost"
              />
              <EditAppointmentButton
                appointment={a}
                dentists={allDentists}
                branches={branches}
                services={services}
                currentUserId={currentUserId}
                currentRoleCode={currentRoleCode}
              />
            </div>
          </div>
        ))}
      </div>

      {prefill && canBook && (
        <NewAppointmentButton
          dentists={allDentists}
          branches={branches}
          services={services}
          specialties={specialties}
          defaultOpen
          onOpenChange={(o) => !o && setPrefill(null)}
          initialDentistId={dentist.id}
          initialDate={date}
          initialTime={prefill.time}
        />
      )}
    </div>
  );
}
