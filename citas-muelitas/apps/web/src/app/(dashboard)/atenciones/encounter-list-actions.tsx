"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Calendar, Loader2, Plus, UserPlus } from "lucide-react";
import type {
  AppointmentSummaryDto,
  BranchDto,
  MeResponse,
  UserSummaryDto,
} from "@muelitas/shared-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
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
import { cn } from "@/lib/utils";
import {
  createEncounterAction,
  searchAppointmentsForCheckInAction,
  searchPatientsForEncounterAction,
} from "./actions";

const blockOutsideClose = {
  onPointerDownOutside: (e: Event) => e.preventDefault(),
  onInteractOutside: (e: Event) => e.preventDefault(),
  onEscapeKeyDown: (e: KeyboardEvent) => e.preventDefault(),
};

interface PatientResult {
  id: string;
  firstName: string;
  lastNamePaternal: string;
  lastNameMaternal: string | null;
  documentType: { code: string };
  documentNumber: string;
  phone: string | null;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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
      const rows = (await searchPatientsForEncounterAction(snapshot)) as PatientResult[];
      if (latestQuery.current === snapshot) {
        setResults(rows);
        setSearching(false);
      }
    }, delayMs);
    return () => window.clearTimeout(handle);
  }, [query, minLength, delayMs]);

  return { results, searching };
}

export function NewEncounterButton({
  dentists,
  branches,
  me,
}: {
  dentists: UserSummaryDto[];
  branches: BranchDto[];
  me: MeResponse;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"appointment" | "free">("appointment");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const [appointments, setAppointments] = useState<AppointmentSummaryDto[]>([]);
  const [loadingAppts, setLoadingAppts] = useState(false);

  const [patientQuery, setPatientQuery] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<PatientResult | null>(null);
  const [showResults, setShowResults] = useState(false);
  const { results, searching } = useDebouncedPatientSearch(patientQuery);

  const activeBranches = branches.filter((b) => b.active);
  const defaultBranchId =
    me.branch && activeBranches.some((b) => b.id === me.branch!.id)
      ? me.branch.id
      : activeBranches[0]?.id ?? "";
  const [branchId, setBranchId] = useState(defaultBranchId);
  const [dentistId, setDentistId] = useState(dentists[0]?.id ?? "");
  const [chiefComplaint, setChiefComplaint] = useState("");

  useEffect(() => {
    if (!open) return;
    if (mode !== "appointment") return;
    setLoadingAppts(true);
    let cancelled = false;
    searchAppointmentsForCheckInAction(todayIso())
      .then((rows) => {
        if (!cancelled) setAppointments(rows);
      })
      .finally(() => {
        if (!cancelled) setLoadingAppts(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, mode]);

  const reset = () => {
    setMode("appointment");
    setAppointments([]);
    setPatientQuery("");
    setSelectedPatient(null);
    setShowResults(false);
    setBranchId(defaultBranchId);
    setDentistId(dentists[0]?.id ?? "");
    setChiefComplaint("");
  };

  const checkInFromAppointment = (appt: AppointmentSummaryDto) => {
    startTransition(async () => {
      const result = await createEncounterAction({
        patientId: appt.patient.id,
        dentistId: appt.dentist.id,
        branchId: appt.branch.id,
        appointmentId: appt.id,
      });
      if (result.ok && result.encounterId) {
        toast.success("Check-in registrado");
        setOpen(false);
        reset();
        router.push(`/atenciones/${result.encounterId}`);
      } else {
        toast.error(result.message ?? "Error.");
      }
    });
  };

  const createFree = () => {
    if (!selectedPatient) {
      toast.error("Selecciona un paciente");
      return;
    }
    if (!dentistId) {
      toast.error("Selecciona un dentista");
      return;
    }
    if (!branchId) {
      toast.error("Selecciona una sede");
      return;
    }
    startTransition(async () => {
      const result = await createEncounterAction({
        patientId: selectedPatient.id,
        dentistId,
        branchId,
        chiefComplaint: chiefComplaint.trim() || null,
      });
      if (result.ok && result.encounterId) {
        toast.success("Atención creada");
        setOpen(false);
        reset();
        router.push(`/atenciones/${result.encounterId}`);
      } else {
        toast.error(result.message ?? "Error.");
      }
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-1 h-4 w-4" />
          Nueva atención
        </Button>
      </DialogTrigger>
      <DialogContent size="lg" {...blockOutsideClose}>
        <DialogHeader>
          <DialogTitle>Nueva atención</DialogTitle>
          <DialogDescription>
            Elige una cita del día para hacer check-in, o crea una atención libre (paciente sin cita previa).
          </DialogDescription>
        </DialogHeader>

        <div className="inline-flex w-fit rounded-lg border border-border/60 bg-card p-1 text-sm">
          <button
            type="button"
            onClick={() => setMode("appointment")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1 transition-colors",
              mode === "appointment"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Calendar className="h-3.5 w-3.5" />
            Desde cita del día
          </button>
          <button
            type="button"
            onClick={() => setMode("free")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1 transition-colors",
              mode === "free"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Atención libre
          </button>
        </div>

        {mode === "appointment" ? (
          <div className="space-y-2">
            {loadingAppts ? (
              <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Buscando citas del día…
              </div>
            ) : appointments.length === 0 ? (
              <p className="rounded-md border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground">
                No hay citas pendientes para hoy. Usa &quot;Atención libre&quot; para crear una atención sin cita previa.
              </p>
            ) : (
              <div className="max-h-[400px] space-y-2 overflow-y-auto pr-1">
                {appointments.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-md border border-border/60 bg-card/50 p-3 text-sm transition-colors hover:bg-accent/30"
                  >
                    <div>
                      <p className="font-medium">
                        {new Date(a.startsAt).toLocaleTimeString("es-PE", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        · {a.patient.firstName} {a.patient.lastNamePaternal}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {a.dentist.firstName} {a.dentist.lastNamePaternal} ·{" "}
                        {a.service?.name ?? "sin servicio"} · {a.branch.name}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => checkInFromAppointment(a)}
                      disabled={isPending}
                    >
                      Check-in
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Paciente</Label>
              {selectedPatient ? (
                <div className="flex items-center justify-between rounded-md border border-input bg-background/60 px-3 py-2">
                  <div>
                    <p className="text-sm font-medium">
                      {selectedPatient.firstName} {selectedPatient.lastNamePaternal}
                      {selectedPatient.lastNameMaternal
                        ? ` ${selectedPatient.lastNameMaternal}`
                        : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {selectedPatient.documentType.code} · {selectedPatient.documentNumber}
                      {selectedPatient.phone ? ` · ${selectedPatient.phone}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPatient(null)}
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
                        {!searching &&
                          results.length === 0 &&
                          patientQuery.trim().length >= 2 && (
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
                              setSelectedPatient(p);
                              setPatientQuery("");
                              setShowResults(false);
                            }}
                            className="flex w-full items-center justify-between border-b border-border/40 px-3 py-2 text-left text-sm last:border-b-0 hover:bg-accent/40"
                          >
                            <span>
                              {p.firstName} {p.lastNamePaternal}
                              {p.lastNameMaternal ? ` ${p.lastNameMaternal}` : ""}
                            </span>
                            <span className="text-xs tabular-nums text-muted-foreground">
                              {p.documentType.code} · {p.documentNumber}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Dentista</Label>
                <Select value={dentistId} onChange={(e) => setDentistId(e.target.value)}>
                  {dentists.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.firstName} {d.lastNamePaternal}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Sede</Label>
                <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                  {activeBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Motivo de consulta (opcional)</Label>
              <Input
                value={chiefComplaint}
                onChange={(e) => setChiefComplaint(e.target.value)}
                placeholder="Ej. Dolor en molar inferior derecho"
                maxLength={500}
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="ghost">
              Cancelar
            </Button>
          </DialogClose>
          {mode === "free" && (
            <Button type="button" onClick={createFree} disabled={isPending}>
              {isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Crear atención
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
