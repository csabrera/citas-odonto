"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Calendar, Loader2, Plus, Trash2 } from "lucide-react";
import type {
  BranchDto,
  DentistScheduleDto,
  UserSummaryDto,
  Weekday,
} from "@muelitas/shared-types";
import { WEEKDAY_LABELS } from "@muelitas/shared-types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { TimePicker } from "@/components/ui/time-picker";
import { Card, CardContent } from "@/components/ui/card";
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
  createScheduleAction,
  deleteScheduleAction,
  listSchedulesAction,
} from "./schedules-actions";

const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export function ScheduleButton({
  collaborator,
  branches,
}: {
  collaborator: UserSummaryDto;
  branches: BranchDto[];
}) {
  const [open, setOpen] = useState(false);
  const [schedules, setSchedules] = useState<DentistScheduleDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [addingFor, setAddingFor] = useState<Weekday | null>(null);
  const [draft, setDraft] = useState<{
    branchId: string;
    startTime: string;
    endTime: string;
  }>({ branchId: "", startTime: "09:00", endTime: "13:00" });
  const [serverError, setServerError] = useState<string | null>(null);
  const router = useRouter();

  const activeBranches = branches.filter((b) => b.active);

  const load = () => {
    setLoading(true);
    startTransition(async () => {
      try {
        const rows = await listSchedulesAction(collaborator.id);
        setSchedules(rows);
      } finally {
        setLoading(false);
      }
    });
  };

  useEffect(() => {
    if (open) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const grouped = useMemo(() => {
    const buckets: Record<Weekday, DentistScheduleDto[]> = {
      1: [],
      2: [],
      3: [],
      4: [],
      5: [],
      6: [],
      7: [],
    };
    for (const s of schedules) buckets[s.weekday].push(s);
    return buckets;
  }, [schedules]);

  const beginAdd = (weekday: Weekday) => {
    setAddingFor(weekday);
    setDraft({
      branchId: activeBranches[0]?.id ?? "",
      startTime: "09:00",
      endTime: "13:00",
    });
    setServerError(null);
  };

  const confirmAdd = () => {
    if (addingFor === null) return;
    setServerError(null);
    startTransition(async () => {
      const result = await createScheduleAction(collaborator.id, {
        branchId: draft.branchId,
        weekday: addingFor,
        startTime: draft.startTime,
        endTime: draft.endTime,
      });
      if (!result.ok) {
        setServerError(result.message ?? "Error.");
        return;
      }
      toast.success("Horario agregado");
      setAddingFor(null);
      load();
      router.refresh();
    });
  };

  const remove = (id: string) => {
    startTransition(async () => {
      const result = await deleteScheduleAction(id);
      if (result.ok) {
        toast.success("Horario eliminado");
        load();
        router.refresh();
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
        if (!next) {
          setAddingFor(null);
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
          Horarios
        </button>
      </DialogTrigger>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>
            Horarios de atención · {collaborator.firstName} {collaborator.lastNamePaternal}
          </DialogTitle>
          <DialogDescription>
            Define las franjas por día de la semana. Pueden ser varias por día (mañana y tarde).
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Cargando…
          </div>
        ) : (
          <div className="space-y-3">
            {WEEKDAYS.map((w) => (
              <Card key={w}>
                <CardContent className="p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <p className="text-sm font-semibold">{WEEKDAY_LABELS[w]}</p>
                      {grouped[w].length === 0 ? (
                        <p className="text-xs text-muted-foreground">Sin horario</p>
                      ) : (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {grouped[w].map((s) => (
                            <span
                              key={s.id}
                              className={cn(
                                "inline-flex items-center gap-2 rounded-md border border-border/60 bg-accent/30 px-2 py-1 text-xs",
                                !s.active && "opacity-50"
                              )}
                            >
                              <span className="tabular-nums font-medium">
                                {s.startTime} — {s.endTime}
                              </span>
                              <span className="text-muted-foreground">· {s.branch.name}</span>
                              <button
                                type="button"
                                onClick={() => remove(s.id)}
                                disabled={isPending}
                                className="text-muted-foreground hover:text-destructive"
                                aria-label="Eliminar"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}

                      {addingFor === w && (
                        <div className="mt-3 grid gap-2 rounded-md border border-border/60 bg-card/40 p-3 sm:grid-cols-4">
                          <div className="space-y-1">
                            <Label className="text-xs">Sede</Label>
                            <Select
                              value={draft.branchId}
                              onChange={(e) =>
                                setDraft((d) => ({ ...d, branchId: e.target.value }))
                              }
                            >
                              {activeBranches.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.name}
                                </option>
                              ))}
                            </Select>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Inicio</Label>
                            <TimePicker
                              value={draft.startTime}
                              onChange={(v) => setDraft((d) => ({ ...d, startTime: v }))}
                              startHour={6}
                              endHour={22}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Fin</Label>
                            <TimePicker
                              value={draft.endTime}
                              onChange={(v) => setDraft((d) => ({ ...d, endTime: v }))}
                              startHour={6}
                              endHour={22}
                            />
                          </div>
                          <div className="flex items-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              onClick={confirmAdd}
                              disabled={isPending}
                            >
                              Guardar
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setAddingFor(null)}
                              disabled={isPending}
                            >
                              Cancelar
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => beginAdd(w)}
                      disabled={isPending || addingFor === w}
                    >
                      <Plus className="mr-1 h-3 w-3" />
                      Franja
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {serverError && (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {serverError}
          </div>
        )}

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="ghost">
              Cerrar
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
