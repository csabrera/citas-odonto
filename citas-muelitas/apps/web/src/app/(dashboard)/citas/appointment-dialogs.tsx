"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Calendar, Loader2, Plus, Save } from "lucide-react";
import type {
  AppointmentStatus,
  AppointmentSummaryDto,
  BranchDto,
  CreateAppointmentRequest,
  ServiceSummaryDto,
  SpecialtyDto,
  UpdateAppointmentRequest,
  UserSummaryDto,
} from "@muelitas/shared-types";
import { APPOINTMENT_STATUS_TRANSITIONS, APPOINTMENT_STATUS_LABELS } from "@muelitas/shared-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
import { PromptDialog } from "@/components/ui/prompt-dialog";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  changeAppointmentStatusAction,
  createAppointmentAction,
  searchPatientsAction,
  updateAppointmentAction,
} from "./actions";

const blockOutsideClose = {
  onPointerDownOutside: (e: Event) => e.preventDefault(),
  onInteractOutside: (e: Event) => e.preventDefault(),
  onEscapeKeyDown: (e: KeyboardEvent) => e.preventDefault(),
};

const schema = z.object({
  patientId: z.string().min(1, "Selecciona un paciente"),
  specialtyId: z.string().optional().or(z.literal("")),
  dentistId: z.string().min(1, "Selecciona un dentista"),
  branchId: z.string().min(1, "Selecciona una sede"),
  serviceId: z.string().optional().or(z.literal("")),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Hora inválida (HH:MM)"),
  durationMinutes: z.number().int().min(5).max(600),
  notes: z.string().max(1000).optional().or(z.literal("")),
});
type FormValues = z.infer<typeof schema>;

const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120, 150, 180];

interface CommonProps {
  dentists: UserSummaryDto[];
  branches: BranchDto[];
  services: ServiceSummaryDto[];
  specialties: SpecialtyDto[];
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function useDebouncedPatientSearch(query: string, minLength = 2, delayMs = 300) {
  const [results, setResults] = useState<PatientResult[]>([]);
  const [searching, setSearching] = useState(false);
  const latestQuery = useRef(query);

  useEffect(() => {
    latestQuery.current = query;
    if (query.trim().length < minLength) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const handle = window.setTimeout(async () => {
      const snapshot = latestQuery.current;
      const rows = await searchPatientsAction(snapshot);
      if (latestQuery.current === snapshot) {
        setResults(rows);
        setSearching(false);
      }
    }, delayMs);
    return () => window.clearTimeout(handle);
  }, [query, minLength, delayMs]);

  return { results, searching, setResults };
}

interface PatientResult {
  id: string;
  firstName: string;
  lastNamePaternal: string;
  lastNameMaternal: string | null;
  documentType: { code: string };
  documentNumber: string;
  phone: string | null;
}

function toLocalDateAndTime(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return { date: `${yyyy}-${mm}-${dd}`, time: `${hh}:${mi}` };
}

function localDateTimeToIso(date: string, time: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mi] = time.split(":").map(Number);
  return new Date(y, m - 1, d, hh, mi, 0, 0).toISOString();
}

function todayIso(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return toLocalDateAndTime(d.toISOString()).date;
}

export function NewAppointmentButton({
  dentists,
  branches,
  services,
  specialties,
  defaultOpen = false,
  onOpenChange,
  initialDentistId,
  initialDate,
  initialTime,
}: CommonProps & {
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  initialDentistId?: string;
  initialDate?: string;
  initialTime?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [patientQuery, setPatientQuery] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<PatientResult | null>(null);
  const [showResults, setShowResults] = useState(false);
  const { results, searching, setResults } = useDebouncedPatientSearch(patientQuery);
  const router = useRouter();

  const activeBranches = branches.filter((b) => b.active);
  const activeServices = services.filter((s) => s.active);

  const defaultValues = useMemo<FormValues>(
    () => ({
      patientId: "",
      specialtyId: "",
      dentistId: initialDentistId ?? "",
      branchId: activeBranches[0]?.id ?? "",
      serviceId: "",
      date: initialDate ?? todayIso(),
      time: initialTime ?? "09:00",
      durationMinutes: 30,
      notes: "",
    }),
    [activeBranches, initialDentistId, initialDate, initialTime]
  );

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues,
  });

  const specialtyId = watch("specialtyId");
  const serviceId = watch("serviceId");
  const dateW = watch("date");
  const timeW = watch("time");
  const dentistW = watch("dentistId");

  const filteredDentists = useMemo(() => {
    if (!specialtyId) return dentists;
    return dentists.filter((d) => d.specialties.some((s) => s.id === specialtyId));
  }, [dentists, specialtyId]);

  useEffect(() => {
    if (dentistW && !filteredDentists.some((d) => d.id === dentistW)) {
      setValue("dentistId", "");
    }
  }, [filteredDentists, dentistW, setValue]);

  useEffect(() => {
    if (serviceId) {
      const service = activeServices.find((s) => s.id === serviceId);
      if (service) setValue("durationMinutes", service.estimatedDurationMinutes);
    }
  }, [serviceId, activeServices, setValue]);

  const pickPatient = (p: PatientResult) => {
    setSelectedPatient(p);
    setValue("patientId", p.id, { shouldValidate: true });
    setResults([]);
    setPatientQuery("");
    setShowResults(false);
  };

  const resetAll = () => {
    reset(defaultValues);
    setSelectedPatient(null);
    setPatientQuery("");
    setResults([]);
    setShowResults(false);
    setServerError(null);
  };

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    const payload: CreateAppointmentRequest = {
      patientId: values.patientId,
      dentistId: values.dentistId,
      branchId: values.branchId,
      serviceId: values.serviceId ? values.serviceId : null,
      startsAt: localDateTimeToIso(values.date, values.time),
      durationMinutes: values.durationMinutes,
      notes: values.notes ? values.notes.trim() : null,
    };

    startTransition(async () => {
      const result = await createAppointmentAction(payload);
      if (!result.ok) {
        setServerError(result.message ?? "Error.");
        return;
      }
      toast.success("Cita reservada");
      resetAll();
      setOpen(false);
      router.refresh();
    });
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        onOpenChange?.(next);
        if (!next) resetAll();
      }}
    >
      {!defaultOpen && (
        <DialogTrigger asChild>
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Nueva cita
          </Button>
        </DialogTrigger>
      )}
      <DialogContent size="lg" {...blockOutsideClose} onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Nueva cita</DialogTitle>
          <DialogDescription>
            Filtra por especialidad para elegir el colaborador correcto. Al escoger un servicio se ajusta la duración.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label>Paciente</Label>
            {selectedPatient ? (
              <div className="flex items-center justify-between rounded-md border border-input bg-background/60 px-3 py-2">
                <div>
                  <p className="text-sm font-medium">
                    {selectedPatient.firstName} {selectedPatient.lastNamePaternal}
                    {selectedPatient.lastNameMaternal ? ` ${selectedPatient.lastNameMaternal}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {selectedPatient.documentType.code} · {selectedPatient.documentNumber}
                    {selectedPatient.phone ? ` · ${selectedPatient.phone}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPatient(null);
                    setValue("patientId", "");
                  }}
                  className="text-xs text-muted-foreground hover:text-destructive"
                >
                  Cambiar
                </button>
              </div>
            ) : (
              <div className="relative">
                <Input
                  placeholder="Escribe nombre, documento o teléfono…"
                  value={patientQuery}
                  onChange={(e) => {
                    setPatientQuery(e.target.value);
                    setShowResults(true);
                  }}
                  onFocus={() => setShowResults(true)}
                  onBlur={() => window.setTimeout(() => setShowResults(false), 150)}
                  autoComplete="off"
                />
                {showResults &&
                  (searching || results.length > 0 || patientQuery.trim().length >= 2) && (
                    <div className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-md border border-border/60 bg-card shadow-lg">
                      {searching && (
                        <div className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Buscando…
                        </div>
                      )}
                      {!searching && results.length === 0 && patientQuery.trim().length >= 2 && (
                        <div className="px-3 py-2 text-sm text-muted-foreground">
                          Sin coincidencias.
                        </div>
                      )}
                      {results.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            pickPatient(p);
                          }}
                          className="flex w-full items-center justify-between border-b border-border/40 px-3 py-2 text-left text-sm last:border-b-0 hover:bg-accent/40"
                        >
                          <span>
                            {p.firstName} {p.lastNamePaternal}
                            {p.lastNameMaternal ? ` ${p.lastNameMaternal}` : ""}
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {p.documentType.code} · {p.documentNumber}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                {errors.patientId && (
                  <p className="mt-1 text-xs text-destructive">{errors.patientId.message}</p>
                )}
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Especialidad (filtra colaboradores)">
              <Select {...register("specialtyId")} disabled={isPending}>
                <option value="">Todas</option>
                {specialties.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Colaborador" error={errors.dentistId?.message}>
              <Combobox
                items={filteredDentists.map((d) => ({
                  value: d.id,
                  label: `${d.firstName} ${d.lastNamePaternal}${
                    d.lastNameMaternal ? ` ${d.lastNameMaternal}` : ""
                  }`,
                  sublabel:
                    d.specialties.length > 0
                      ? d.specialties.map((s) => s.name).join(" · ")
                      : undefined,
                }))}
                value={dentistW}
                onChange={(v) => setValue("dentistId", v, { shouldValidate: true })}
                placeholder="— Selecciona colaborador —"
                emptyText={
                  specialtyId
                    ? "Ningún colaborador con esta especialidad"
                    : "Sin colaboradores"
                }
                disabled={isPending}
              />
              {specialtyId && filteredDentists.length === 0 && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  Ningún colaborador tiene esta especialidad.
                </p>
              )}
            </Field>
            <Field label="Sede" error={errors.branchId?.message}>
              <Select {...register("branchId")} disabled={isPending}>
                {activeBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Servicio (opcional)">
              <Select {...register("serviceId")} disabled={isPending}>
                <option value="">Sin servicio</option>
                {activeServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {s.estimatedDurationMinutes} min
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Fecha" error={errors.date?.message}>
              <DatePicker
                value={dateW}
                onChange={(v) => setValue("date", v, { shouldValidate: true })}
                minDate={startOfToday()}
                disabled={isPending}
              />
            </Field>
            <Field label="Hora" error={errors.time?.message}>
              <TimePicker
                value={timeW}
                onChange={(v) => setValue("time", v, { shouldValidate: true })}
                disabled={isPending}
              />
            </Field>
            <Field label="Duración" error={errors.durationMinutes?.message}>
              <Select
                {...register("durationMinutes", { valueAsNumber: true })}
                disabled={isPending}
              >
                {DURATION_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </Select>
              {serviceId && (
                <p className="text-xs text-muted-foreground">
                  Ajustada automáticamente al servicio (edítala si necesitas).
                </p>
              )}
            </Field>
            <div className="sm:col-span-2">
              <Field label="Notas (opcional)">
                <textarea
                  {...register("notes")}
                  disabled={isPending}
                  maxLength={1000}
                  rows={2}
                  className="flex w-full rounded-md border border-input bg-background/60 px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                />
              </Field>
            </div>
          </div>

          {serverError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </div>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost" disabled={isPending}>
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Reservando…
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Reservar cita
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const editSchema = z.object({
  dentistId: z.string().min(1),
  branchId: z.string().min(1),
  serviceId: z.string().optional().or(z.literal("")),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  durationMinutes: z.number().int().min(5).max(600),
  notes: z.string().max(1000).optional().or(z.literal("")),
});
type EditFormValues = z.infer<typeof editSchema>;

export function EditAppointmentButton({
  appointment,
  dentists,
  branches,
  services,
  currentUserId,
  currentRoleCode,
}: {
  appointment: AppointmentSummaryDto;
  dentists: UserSummaryDto[];
  branches: BranchDto[];
  services: ServiceSummaryDto[];
  currentUserId: string;
  currentRoleCode: string;
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [cancelPromptOpen, setCancelPromptOpen] = useState(false);
  const router = useRouter();

  const activeBranches = branches.filter(
    (b) => b.active || b.id === appointment.branch.id
  );

  const { date, time } = toLocalDateAndTime(appointment.startsAt);
  const editable = ["SCHEDULED", "CONFIRMED"].includes(appointment.status);
  const canEditMain =
    editable && (currentRoleCode === "ADMIN" || currentRoleCode === "RECEPCION" || currentRoleCode === "ASISTENTE");
  const transitions = APPOINTMENT_STATUS_TRANSITIONS[appointment.status];
  const availableTransitions = transitions.filter((to) => {
    if (currentRoleCode === "DENTISTA") {
      if (appointment.dentist.id !== currentUserId) return false;
      return to === "IN_PROGRESS" || to === "COMPLETED";
    }
    return true;
  });

  const defaultValues = useMemo<EditFormValues>(
    () => ({
      dentistId: appointment.dentist.id,
      branchId: appointment.branch.id,
      serviceId: appointment.service?.id ?? "",
      date,
      time,
      durationMinutes: appointment.durationMinutes,
      notes: "",
    }),
    [appointment, date, time]
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<EditFormValues>({
    resolver: zodResolver(editSchema),
    defaultValues,
  });

  const serviceIdW = watch("serviceId");
  const dateW = watch("date");
  const timeW = watch("time");
  const selectedService = serviceIdW ? services.find((s) => s.id === serviceIdW) : null;

  useEffect(() => {
    if (selectedService && selectedService.id !== appointment.service?.id) {
      setValue("durationMinutes", selectedService.estimatedDurationMinutes);
    }
  }, [selectedService, setValue, appointment.service?.id]);

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    const payload: UpdateAppointmentRequest = {
      dentistId: values.dentistId,
      branchId: values.branchId,
      serviceId: values.serviceId ? values.serviceId : null,
      startsAt: localDateTimeToIso(values.date, values.time),
      durationMinutes: values.durationMinutes,
      notes: values.notes ? values.notes.trim() : undefined,
    };
    startTransition(async () => {
      const result = await updateAppointmentAction(appointment.id, payload);
      if (!result.ok) {
        setServerError(result.message ?? "Error.");
        return;
      }
      toast.success("Cita actualizada");
      setOpen(false);
      router.refresh();
    });
  });

  const applyStatus = (to: AppointmentStatus) => {
    if (to === "CANCELLED") {
      setCancelPromptOpen(true);
      return;
    }
    performStatusChange(to, null);
  };

  const performStatusChange = (to: AppointmentStatus, cancelReason: string | null) => {
    setServerError(null);
    startTransition(async () => {
      const result = await changeAppointmentStatusAction(appointment.id, {
        status: to,
        cancelReason,
      });
      if (!result.ok) {
        setServerError(result.message ?? "Error.");
        return;
      }
      toast.success(`Estado: ${APPOINTMENT_STATUS_LABELS[to]}`);
      setCancelPromptOpen(false);
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          reset(defaultValues);
          setServerError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
        >
          <Calendar className="h-3.5 w-3.5" />
          Ver
        </button>
      </DialogTrigger>
      <DialogContent size="lg" {...blockOutsideClose} onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>
            {appointment.patient.firstName} {appointment.patient.lastNamePaternal}
          </DialogTitle>
          <DialogDescription>
            {new Date(appointment.startsAt).toLocaleString("es-PE", {
              dateStyle: "long",
              timeStyle: "short",
            })}{" "}
            · {APPOINTMENT_STATUS_LABELS[appointment.status]}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Dentista" error={errors.dentistId?.message}>
              <Select {...register("dentistId")} disabled={isPending || !canEditMain}>
                {dentists.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.firstName} {d.lastNamePaternal}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Sede" error={errors.branchId?.message}>
              <Select {...register("branchId")} disabled={isPending || !canEditMain}>
                {activeBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Servicio">
              <Select {...register("serviceId")} disabled={isPending || !canEditMain}>
                <option value="">Sin servicio</option>
                {services
                  .filter((s) => s.active || s.id === appointment.service?.id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} · {s.estimatedDurationMinutes} min
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="Duración">
              <Select
                {...register("durationMinutes", { valueAsNumber: true })}
                disabled={isPending || !canEditMain}
              >
                {DURATION_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Fecha" error={errors.date?.message}>
              <DatePicker
                value={dateW}
                onChange={(v) => setValue("date", v, { shouldValidate: true })}
                disabled={isPending || !canEditMain}
              />
            </Field>
            <Field label="Hora" error={errors.time?.message}>
              <TimePicker
                value={timeW}
                onChange={(v) => setValue("time", v, { shouldValidate: true })}
                disabled={isPending || !canEditMain}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Notas">
                <textarea
                  {...register("notes")}
                  disabled={isPending || !canEditMain}
                  maxLength={1000}
                  rows={2}
                  className="flex w-full rounded-md border border-input bg-background/60 px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                />
              </Field>
            </div>
          </div>

          {serverError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
            <div className="flex flex-wrap gap-2">
              {availableTransitions.map((to) => (
                <Button
                  key={to}
                  type="button"
                  variant={to === "CANCELLED" || to === "NO_SHOW" ? "outline" : "secondary"}
                  size="sm"
                  onClick={() => applyStatus(to)}
                  disabled={isPending}
                >
                  {APPOINTMENT_STATUS_LABELS[to]}
                </Button>
              ))}
            </div>
            <div className="flex gap-2">
              <DialogClose asChild>
                <Button type="button" variant="ghost" disabled={isPending}>
                  Cerrar
                </Button>
              </DialogClose>
              {canEditMain && (
                <Button type="submit" disabled={isPending}>
                  {isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Guardando…
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Guardar
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </form>
      </DialogContent>
      <PromptDialog
        open={cancelPromptOpen}
        onOpenChange={setCancelPromptOpen}
        title="Cancelar cita"
        description="Esta acción no se puede deshacer. Indica el motivo para el registro (opcional pero recomendado)."
        fieldLabel="Motivo de la cancelación"
        placeholder="Paciente no puede asistir, reagendado por WhatsApp, etc."
        confirmLabel="Cancelar cita"
        cancelLabel="Volver"
        destructive
        onConfirm={(value) => performStatusChange("CANCELLED", value.length > 0 ? value : null)}
      />
    </Dialog>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
