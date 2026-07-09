"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { AlertTriangle, Loader2, Pencil, Plus, Save, Ban } from "lucide-react";
import type { AllergyDto, AllergySeverity } from "@muelitas/shared-types";
import { ALLERGY_SEVERITY_LABELS } from "@muelitas/shared-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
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
import { registerUppercase } from "@/lib/form-utils";
import { cn } from "@/lib/utils";
import { createAllergyAction, updateAllergyAction } from "./actions";

const blockOutsideClose = {
  onPointerDownOutside: (e: Event) => e.preventDefault(),
  onInteractOutside: (e: Event) => e.preventDefault(),
  onEscapeKeyDown: (e: KeyboardEvent) => e.preventDefault(),
};

const schema = z.object({
  substance: z.string().min(2, "Requerido").max(120),
  severity: z.enum(["LEVE", "MODERADA", "SEVERA"]),
  reaction: z.string().max(200).optional().or(z.literal("")),
  notes: z.string().max(500).optional().or(z.literal("")),
});
type FormValues = z.infer<typeof schema>;

const severityStyle: Record<AllergySeverity, string> = {
  LEVE: "bg-yellow-100 text-yellow-800 dark:bg-yellow-500/20 dark:text-yellow-300",
  MODERADA: "bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300",
  SEVERA: "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300",
};

interface Props {
  patientId: string;
  allergies: AllergyDto[];
  canWrite: boolean;
}

export function AllergiesPanel({ patientId, allergies, canWrite }: Props) {
  const active = useMemo(() => allergies.filter((a) => a.active), [allergies]);
  const inactive = useMemo(() => allergies.filter((a) => !a.active), [allergies]);
  const hasSevere = active.some((a) => a.severity === "SEVERA");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Alergias</h2>
          <p className="text-sm text-muted-foreground">
            Sustancias a evitar durante procedimientos y prescripciones.
          </p>
        </div>
        {canWrite && <NewAllergyDialog patientId={patientId} />}
      </div>

      {hasSevere && (
        <div className="flex items-center gap-2 rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-800 dark:text-rose-300">
          <AlertTriangle className="h-4 w-4" />
          Este paciente tiene alergias SEVERAS activas — revisa antes de recetar o anestesiar.
        </div>
      )}

      {active.length === 0 && inactive.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Sin alergias registradas.
          </CardContent>
        </Card>
      ) : (
        <>
          {active.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {active.map((a) => (
                <AllergyCard
                  key={a.id}
                  allergy={a}
                  canWrite={canWrite}
                  patientId={patientId}
                />
              ))}
            </div>
          )}
          {inactive.length > 0 && (
            <div>
              <h3 className="mb-3 mt-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Históricas (inactivas)
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {inactive.map((a) => (
                  <AllergyCard
                    key={a.id}
                    allergy={a}
                    canWrite={canWrite}
                    patientId={patientId}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function AllergyCard({
  allergy,
  canWrite,
  patientId,
}: {
  allergy: AllergyDto;
  canWrite: boolean;
  patientId: string;
}) {
  return (
    <Card
      className={cn(
        "border-border/60",
        !allergy.active && "opacity-70",
        allergy.severity === "SEVERA" && allergy.active && "border-rose-500/40"
      )}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="font-semibold">{allergy.substance}</p>
              {!allergy.active && (
                <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  <Ban className="h-3 w-3" />
                  Inactiva
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs font-medium",
                  severityStyle[allergy.severity]
                )}
              >
                {ALLERGY_SEVERITY_LABELS[allergy.severity]}
              </span>
              {allergy.reaction && (
                <span className="text-xs text-muted-foreground">· {allergy.reaction}</span>
              )}
            </div>
            {allergy.notes && (
              <p className="mt-2 text-xs text-muted-foreground">{allergy.notes}</p>
            )}
            <p className="mt-2 text-[11px] text-muted-foreground">
              Registrado por {allergy.createdBy.firstName} {allergy.createdBy.lastNamePaternal} ·{" "}
              {new Date(allergy.createdAt).toLocaleDateString("es-PE", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </p>
          </div>
          {canWrite && <EditAllergyDialog patientId={patientId} allergy={allergy} />}
        </div>
      </CardContent>
    </Card>
  );
}

function NewAllergyDialog({ patientId }: { patientId: string }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { substance: "", severity: "MODERADA", reaction: "", notes: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await createAllergyAction(patientId, {
        substance: values.substance.trim(),
        severity: values.severity,
        reaction: values.reaction ? values.reaction.trim() : null,
        notes: values.notes ? values.notes.trim() : null,
      });
      if (!result.ok) {
        setServerError(result.message ?? "Error.");
        return;
      }
      toast.success("Alergia registrada");
      reset();
      setOpen(false);
      router.refresh();
    });
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          reset();
          setServerError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Nueva alergia
        </Button>
      </DialogTrigger>
      <DialogContent size="md" {...blockOutsideClose} onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Nueva alergia</DialogTitle>
          <DialogDescription>Se guarda como activa por defecto.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label>Sustancia</Label>
            <Input
              {...registerUppercase(register, "substance")}
              disabled={isPending}
              maxLength={120}
              className="uppercase"
              placeholder="PENICILINA, LÁTEX, ANESTESIA LOCAL…"
              autoFocus
            />
            {errors.substance && (
              <p className="text-xs text-destructive">{errors.substance.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Severidad</Label>
            <Select {...register("severity")} disabled={isPending}>
              <option value="LEVE">Leve</option>
              <option value="MODERADA">Moderada</option>
              <option value="SEVERA">Severa</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Reacción típica (opcional)</Label>
            <Input
              {...register("reaction")}
              disabled={isPending}
              maxLength={200}
              placeholder="Erupción cutánea, edema, anafilaxia…"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Notas (opcional)</Label>
            <textarea
              {...register("notes")}
              disabled={isPending}
              maxLength={500}
              rows={2}
              className="flex w-full rounded-md border border-input bg-background/60 px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            />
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
                  Guardando…
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Registrar
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditAllergyDialog({
  patientId,
  allergy,
}: {
  patientId: string;
  allergy: AllergyDto;
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      substance: allergy.substance,
      severity: allergy.severity,
      reaction: allergy.reaction ?? "",
      notes: allergy.notes ?? "",
    },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await updateAllergyAction(patientId, allergy.id, {
        substance: values.substance.trim(),
        severity: values.severity,
        reaction: values.reaction ? values.reaction.trim() : null,
        notes: values.notes ? values.notes.trim() : null,
      });
      if (!result.ok) {
        setServerError(result.message ?? "Error.");
        return;
      }
      toast.success("Alergia actualizada");
      setOpen(false);
      router.refresh();
    });
  });

  const toggleActive = () => {
    startTransition(async () => {
      const result = await updateAllergyAction(patientId, allergy.id, {
        active: !allergy.active,
      });
      if (result.ok) {
        toast.success(allergy.active ? "Alergia desactivada" : "Alergia reactivada");
        setOpen(false);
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
          reset();
          setServerError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          className="text-xs text-muted-foreground hover:text-primary transition-colors"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </DialogTrigger>
      <DialogContent size="md" {...blockOutsideClose} onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Editar alergia</DialogTitle>
          <DialogDescription>{allergy.substance}</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label>Sustancia</Label>
            <Input
              {...registerUppercase(register, "substance")}
              disabled={isPending}
              maxLength={120}
              className="uppercase"
            />
            {errors.substance && (
              <p className="text-xs text-destructive">{errors.substance.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Severidad</Label>
            <Select {...register("severity")} disabled={isPending}>
              <option value="LEVE">Leve</option>
              <option value="MODERADA">Moderada</option>
              <option value="SEVERA">Severa</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Reacción</Label>
            <Input {...register("reaction")} disabled={isPending} maxLength={200} />
          </div>
          <div className="space-y-1.5">
            <Label>Notas</Label>
            <textarea
              {...register("notes")}
              disabled={isPending}
              maxLength={500}
              rows={2}
              className="flex w-full rounded-md border border-input bg-background/60 px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            />
          </div>

          {serverError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-border/60 pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleActive}
              disabled={isPending}
            >
              {allergy.active ? "Marcar inactiva" : "Reactivar"}
            </Button>
            <div className="flex gap-2">
              <DialogClose asChild>
                <Button type="button" variant="ghost" disabled={isPending}>
                  Cerrar
                </Button>
              </DialogClose>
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
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
