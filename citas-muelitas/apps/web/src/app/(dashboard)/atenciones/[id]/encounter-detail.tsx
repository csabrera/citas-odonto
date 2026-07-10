"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ChevronRight,
  Clock,
  Loader2,
  Play,
  Plus,
  Save,
  Stethoscope,
  Trash2,
  X,
} from "lucide-react";
import type {
  EncounterDetailDto,
  EncounterStatus,
  MeResponse,
  ServiceSummaryDto,
} from "@muelitas/shared-types";
import {
  ENCOUNTER_STATUS_LABELS,
  validNextEncounterStatuses,
} from "@muelitas/shared-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { PromptDialog } from "@/components/ui/prompt-dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import {
  addEncounterServiceAction,
  removeEncounterServiceAction,
  transitionEncounterAction,
  updateEncounterAction,
} from "../actions";

const statusStyle: Record<EncounterStatus, string> = {
  RECEPCIONADO: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
  EN_TRIAJE: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  EN_ATENCION: "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300",
  FINALIZADO: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  CANCELADO: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
};

function canWriteFor(
  me: MeResponse,
  encounter: EncounterDetailDto
): boolean {
  if (encounter.status === "FINALIZADO" || encounter.status === "CANCELADO") return false;
  if (me.role.code === "ADMIN") return true;
  return me.role.code === "DENTISTA" && me.id === encounter.dentist.id;
}

function canTransitionTo(
  me: MeResponse,
  encounter: EncounterDetailDto,
  target: EncounterStatus
): boolean {
  if (me.role.code === "ADMIN") return true;
  if (target === "EN_TRIAJE") {
    return me.role.code === "ASISTENTE" || me.role.code === "RECEPCION";
  }
  if (target === "EN_ATENCION" || target === "FINALIZADO") {
    return me.role.code === "DENTISTA" && me.id === encounter.dentist.id;
  }
  return false;
}

export function EncounterDetailView({
  encounter,
  services,
  me,
}: {
  encounter: EncounterDetailDto;
  services: ServiceSummaryDto[];
  me: MeResponse;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [notes, setNotes] = useState(encounter.notes ?? "");
  const [chiefComplaint, setChiefComplaint] = useState(encounter.chiefComplaint ?? "");
  const [cancelOpen, setCancelOpen] = useState(false);
  const canEdit = canWriteFor(me, encounter);
  const nextStatuses = validNextEncounterStatuses(encounter.status);

  const doTransition = (target: EncounterStatus, cancelReason?: string) => {
    startTransition(async () => {
      const result = await transitionEncounterAction(encounter.id, {
        status: target,
        cancelReason: cancelReason ?? null,
      });
      if (result.ok) {
        toast.success(`Marcado como ${ENCOUNTER_STATUS_LABELS[target]}`);
        router.refresh();
      } else {
        toast.error(result.message ?? "Error.");
      }
    });
  };

  const saveNotes = () => {
    startTransition(async () => {
      const result = await updateEncounterAction(encounter.id, {
        chiefComplaint: chiefComplaint.trim() || null,
        notes: notes.trim() || null,
      });
      if (result.ok) {
        toast.success("Notas guardadas");
        router.refresh();
      } else {
        toast.error(result.message ?? "Error.");
      }
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Status column */}
      <Card className="lg:col-span-1">
        <CardContent className="space-y-4 p-5">
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Estado</p>
            <span
              className={cn(
                "mt-1 inline-flex items-center rounded-full px-3 py-1 text-sm font-medium",
                statusStyle[encounter.status]
              )}
            >
              {ENCOUNTER_STATUS_LABELS[encounter.status]}
            </span>
          </div>

          {nextStatuses.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Avanzar
              </p>
              {nextStatuses
                .filter((s) => s !== "CANCELADO")
                .map((target) => {
                  const allowed = canTransitionTo(me, encounter, target);
                  if (!allowed) return null;
                  return (
                    <Button
                      key={target}
                      type="button"
                      variant="secondary"
                      className="w-full justify-between"
                      onClick={() => doTransition(target)}
                      disabled={isPending}
                    >
                      <span className="inline-flex items-center gap-2">
                        {target === "EN_ATENCION" && <Play className="h-3.5 w-3.5" />}
                        {target === "EN_TRIAJE" && <Stethoscope className="h-3.5 w-3.5" />}
                        {target === "FINALIZADO" && <Clock className="h-3.5 w-3.5" />}
                        {ENCOUNTER_STATUS_LABELS[target]}
                      </span>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  );
                })}

              {me.role.code === "ADMIN" && nextStatuses.includes("CANCELADO") && (
                <>
                  <Button
                    type="button"
                    variant="destructive"
                    className="w-full justify-between"
                    onClick={() => setCancelOpen(true)}
                    disabled={isPending}
                  >
                    <span className="inline-flex items-center gap-2">
                      <X className="h-3.5 w-3.5" />
                      Cancelar atención
                    </span>
                  </Button>
                  <PromptDialog
                    open={cancelOpen}
                    onOpenChange={setCancelOpen}
                    title="Cancelar atención"
                    description="Indica el motivo. La atención quedará en estado Cancelado."
                    fieldLabel="Motivo"
                    placeholder="Ej. Paciente se retiró"
                    confirmLabel="Cancelar atención"
                    destructive
                    required
                    onConfirm={(reason) => {
                      setCancelOpen(false);
                      doTransition("CANCELADO", reason);
                    }}
                  />
                </>
              )}
            </div>
          )}

          <div className="space-y-1 pt-2 text-xs text-muted-foreground">
            {encounter.triagedAt && (
              <p>
                Triaje: {new Date(encounter.triagedAt).toLocaleString("es-PE", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </p>
            )}
            {encounter.startedAt && (
              <p>
                Inicio: {new Date(encounter.startedAt).toLocaleString("es-PE", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </p>
            )}
            {encounter.finishedAt && (
              <p>
                Fin: {new Date(encounter.finishedAt).toLocaleString("es-PE", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </p>
            )}
            {encounter.cancelledAt && encounter.cancelReason && (
              <p className="text-destructive">Cancelada: {encounter.cancelReason}</p>
            )}
            {encounter.appointmentId && (
              <p>Origen: cita agendada</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Notes column */}
      <Card className="lg:col-span-2">
        <CardContent className="space-y-4 p-5">
          <div>
            <Label htmlFor="chief" className="text-xs uppercase tracking-wider">
              Motivo de consulta
            </Label>
            <Input
              id="chief"
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="Motivo de consulta"
              disabled={!canEdit || isPending}
              maxLength={500}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="notes" className="text-xs uppercase tracking-wider">
              Notas clínicas
            </Label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                canEdit
                  ? "Registra los hallazgos, procedimientos y observaciones"
                  : "Sin notas"
              }
              disabled={!canEdit || isPending}
              maxLength={4000}
              rows={6}
              className="mt-1 flex w-full rounded-md border border-input bg-background/60 px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
          {canEdit && (
            <div className="flex justify-end">
              <Button type="button" onClick={saveNotes} disabled={isPending}>
                {isPending ? (
                  <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-1 h-4 w-4" />
                )}
                Guardar
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Services */}
      <Card className="lg:col-span-3">
        <CardContent className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Servicios realizados</h2>
              <p className="text-xs text-muted-foreground">
                Se guarda el precio unitario al momento de agregar (snapshot).
              </p>
            </div>
            <p className="text-right tabular-nums">
              <span className="text-xs uppercase text-muted-foreground">Total</span>
              <span className="ml-2 text-xl font-semibold">S/ {encounter.totalAmount}</span>
            </p>
          </div>

          <ServicesTable
            encounter={encounter}
            services={services}
            canEdit={canEdit}
          />
        </CardContent>
      </Card>
    </div>
  );
}

function ServicesTable({
  encounter,
  services,
  canEdit,
}: {
  encounter: EncounterDetailDto;
  services: ServiceSummaryDto[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [unitPrice, setUnitPrice] = useState("");

  const addService = () => {
    if (!serviceId) {
      toast.error("Selecciona un servicio");
      return;
    }
    startTransition(async () => {
      const result = await addEncounterServiceAction(encounter.id, {
        serviceId,
        quantity,
        unitPrice: unitPrice.trim() || undefined,
      });
      if (result.ok) {
        toast.success("Servicio agregado");
        setUnitPrice("");
        setQuantity(1);
        router.refresh();
      } else {
        toast.error(result.message ?? "Error.");
      }
    });
  };

  const removeService = (id: string) => {
    startTransition(async () => {
      const result = await removeEncounterServiceAction(encounter.id, id);
      if (result.ok) {
        toast.success("Servicio eliminado");
        router.refresh();
      } else {
        toast.error(result.message ?? "Error.");
      }
    });
  };

  return (
    <div className="space-y-3">
      {canEdit && (
        <div className="grid gap-2 rounded-md border border-border/60 bg-card/40 p-3 sm:grid-cols-[2fr_100px_140px_auto]">
          <div className="space-y-1">
            <Label className="text-xs">Servicio</Label>
            <Select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — S/ {s.basePrice}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Cantidad</Label>
            <Input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Precio unitario (opcional)</Label>
            <Input
              type="text"
              inputMode="decimal"
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              placeholder="por defecto: precio base"
            />
          </div>
          <div className="flex items-end">
            <Button type="button" onClick={addService} disabled={isPending}>
              <Plus className="mr-1 h-4 w-4" />
              Agregar
            </Button>
          </div>
        </div>
      )}

      {encounter.services.length === 0 ? (
        <p className="rounded-md border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground">
          Aún no se han registrado servicios.
        </p>
      ) : (
        <div className="overflow-x-auto"><table className="w-full min-w-[540px] text-sm">
          <thead className="border-b border-border/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="w-12 px-2 py-2 text-right font-medium">#</th>
              <th className="px-2 py-2 font-medium">Servicio</th>
              <th className="px-2 py-2 text-right font-medium">Cantidad</th>
              <th className="px-2 py-2 text-right font-medium">Unitario</th>
              <th className="px-2 py-2 text-right font-medium">Subtotal</th>
              {canEdit && <th className="w-12 px-2 py-2"></th>}
            </tr>
          </thead>
          <tbody>
            {encounter.services.map((row, idx) => (
              <tr key={row.id} className="border-b border-border/30 last:border-b-0">
                <td className="px-2 py-2 text-right tabular-nums text-muted-foreground">
                  {idx + 1}
                </td>
                <td className="px-2 py-2">{row.service.name}</td>
                <td className="px-2 py-2 text-right tabular-nums">{row.quantity}</td>
                <td className="px-2 py-2 text-right tabular-nums">S/ {row.unitPrice}</td>
                <td className="px-2 py-2 text-right tabular-nums font-medium">
                  S/ {row.subtotal}
                </td>
                {canEdit && (
                  <td className="px-2 py-2 text-right">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <button
                          type="button"
                          className="text-muted-foreground hover:text-destructive"
                          aria-label="Quitar servicio"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>¿Quitar servicio?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Esta acción no puede deshacerse.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Volver</AlertDialogCancel>
                          <AlertDialogAction onClick={() => removeService(row.id)}>
                            Quitar
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </div>
  );
}
