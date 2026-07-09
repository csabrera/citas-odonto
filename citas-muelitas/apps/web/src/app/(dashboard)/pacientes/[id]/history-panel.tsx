"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { AlertTriangle, Loader2, Plus, Save, Ban } from "lucide-react";
import type {
  MedicalHistoryEntryDto,
  MedicalHistoryType,
} from "@muelitas/shared-types";
import { MEDICAL_HISTORY_TYPE_LABELS } from "@muelitas/shared-types";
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
import { PromptDialog } from "@/components/ui/prompt-dialog";
import {
  createMedicalHistoryEntryAction,
  voidMedicalHistoryEntryAction,
} from "./actions";

const blockOutsideClose = {
  onPointerDownOutside: (e: Event) => e.preventDefault(),
  onInteractOutside: (e: Event) => e.preventDefault(),
  onEscapeKeyDown: (e: KeyboardEvent) => e.preventDefault(),
};

const schema = z.object({
  type: z.string().min(1),
  title: z.string().min(2, "Requerido").max(120),
  description: z.string().min(1, "Requerido").max(4000),
});
type FormValues = z.infer<typeof schema>;

const TYPES: MedicalHistoryType[] = [
  "ANAMNESIS",
  "ANTECEDENTE_FAMILIAR",
  "CONDICION_CRONICA",
  "MEDICACION_ACTUAL",
  "ANTECEDENTE_QUIRURGICO",
  "ANTECEDENTE_ODONTOLOGICO",
  "OBSERVACION",
  "EXAMEN",
];

interface Props {
  patientId: string;
  entries: MedicalHistoryEntryDto[];
  canWrite: boolean;
  canVoid: boolean;
}

export function HistoryPanel({ patientId, entries, canWrite, canVoid }: Props) {
  const [voidTargetId, setVoidTargetId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const grouped = useMemo(() => {
    const buckets: Record<string, MedicalHistoryEntryDto[]> = {};
    for (const e of entries) {
      const key = new Date(e.authoredAt).toLocaleDateString("es-PE", {
        year: "numeric",
        month: "long",
      });
      (buckets[key] ??= []).push(e);
    }
    return buckets;
  }, [entries]);

  const confirmVoid = (voidReason: string) => {
    if (!voidTargetId) return;
    startTransition(async () => {
      const result = await voidMedicalHistoryEntryAction(patientId, voidTargetId, {
        voidReason,
      });
      if (result.ok) {
        toast.success("Entrada anulada");
        setVoidTargetId(null);
        router.refresh();
      } else {
        toast.error(result.message ?? "No se pudo anular.");
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Historia clínica</h2>
          <p className="text-sm text-muted-foreground">
            Registro append-only. Correcciones se hacen anulando y creando una nueva entrada.
          </p>
        </div>
        {canWrite && <NewEntryDialog patientId={patientId} />}
      </div>

      {entries.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Sin entradas registradas.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([month, items]) => (
            <div key={month}>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {month}
              </h3>
              <div className="space-y-3">
                {items.map((e) => (
                  <EntryCard
                    key={e.id}
                    entry={e}
                    canVoid={canVoid}
                    isPending={isPending}
                    onVoid={() => setVoidTargetId(e.id)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <PromptDialog
        open={voidTargetId !== null}
        onOpenChange={(next) => {
          if (!next) setVoidTargetId(null);
        }}
        title="Anular entrada"
        description="Indica el motivo (queda registrado en el historial de auditoría). La entrada NO se elimina."
        fieldLabel="Motivo de la anulación"
        placeholder="Se registró en el paciente equivocado, error de datos, etc."
        confirmLabel="Anular"
        cancelLabel="Volver"
        destructive
        required
        onConfirm={confirmVoid}
      />
    </div>
  );
}

function EntryCard({
  entry,
  canVoid,
  isPending,
  onVoid,
}: {
  entry: MedicalHistoryEntryDto;
  canVoid: boolean;
  isPending: boolean;
  onVoid: () => void;
}) {
  return (
    <Card
      className={
        entry.voided ? "border-border/40 bg-muted/30" : "border-border/60"
      }
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
                {MEDICAL_HISTORY_TYPE_LABELS[entry.type]}
              </span>
              {entry.voided && (
                <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-xs font-medium text-destructive">
                  <Ban className="h-3 w-3" />
                  Anulada
                </span>
              )}
            </div>
            <p
              className={`mt-2 font-semibold ${
                entry.voided ? "text-muted-foreground line-through" : ""
              }`}
            >
              {entry.title}
            </p>
            <p
              className={`mt-1 whitespace-pre-wrap text-sm ${
                entry.voided ? "text-muted-foreground/70 line-through" : "text-foreground/80"
              }`}
            >
              {entry.description}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Por {entry.authoredBy.firstName} {entry.authoredBy.lastNamePaternal} ·{" "}
              {new Date(entry.authoredAt).toLocaleString("es-PE", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
            {entry.voided && entry.voidedAt && (
              <div className="mt-2 rounded-md border border-destructive/20 bg-destructive/5 p-2 text-xs text-destructive">
                <p>
                  <strong>Motivo de anulación:</strong> {entry.voidReason}
                </p>
                <p className="mt-0.5 text-destructive/80">
                  Anulada por {entry.voidedBy?.firstName} {entry.voidedBy?.lastNamePaternal} ·{" "}
                  {new Date(entry.voidedAt).toLocaleString("es-PE", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
            )}
          </div>
          {canVoid && !entry.voided && (
            <button
              type="button"
              onClick={onVoid}
              disabled={isPending}
              className="text-xs text-muted-foreground hover:text-destructive transition-colors"
            >
              Anular
            </button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function NewEntryDialog({ patientId }: { patientId: string }) {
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
    defaultValues: { type: "OBSERVACION", title: "", description: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await createMedicalHistoryEntryAction(patientId, {
        type: values.type as MedicalHistoryType,
        title: values.title.trim(),
        description: values.description.trim(),
      });
      if (!result.ok) {
        setServerError(result.message ?? "Error.");
        return;
      }
      toast.success("Entrada registrada");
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
          Nueva entrada
        </Button>
      </DialogTrigger>
      <DialogContent size="md" {...blockOutsideClose} onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Nueva entrada en historia clínica</DialogTitle>
          <DialogDescription>
            Esta entrada queda como registro permanente. Correcciones se hacen anulando.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label>Tipo</Label>
            <Select {...register("type")} disabled={isPending}>
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {MEDICAL_HISTORY_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Título</Label>
            <Input
              {...register("title")}
              disabled={isPending}
              maxLength={120}
              placeholder="Diabetes tipo 2 controlada, Anafilaxia a penicilina, etc."
              autoFocus
            />
            {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label>Descripción</Label>
            <textarea
              {...register("description")}
              disabled={isPending}
              maxLength={4000}
              rows={5}
              className="flex w-full rounded-md border border-input bg-background/60 px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              placeholder="Detalles clínicos relevantes, dosis, contexto, etc."
            />
            {errors.description && (
              <p className="text-xs text-destructive">{errors.description.message}</p>
            )}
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

// Unused import guard
void AlertTriangle;
