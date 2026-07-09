"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Pencil, Save } from "lucide-react";
import type {
  BranchDto,
  SpecialtyDto,
  UpdateUserRequest,
  UserSummaryDto,
} from "@muelitas/shared-types";
import { Button } from "@/components/ui/button";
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
import { updateCollaboratorAction } from "./actions";

const blockOutsideClose = {
  onPointerDownOutside: (e: Event) => e.preventDefault(),
  onInteractOutside: (e: Event) => e.preventDefault(),
  onEscapeKeyDown: (e: KeyboardEvent) => e.preventDefault(),
};

export function EditCollaboratorButton({
  collaborator,
  specialties,
  branches,
}: {
  collaborator: UserSummaryDto;
  specialties: SpecialtyDto[];
  branches: BranchDto[];
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const router = useRouter();

  const initialSpecialtyIds = useMemo(
    () => new Set(collaborator.specialties.map((s) => s.id)),
    [collaborator]
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(initialSpecialtyIds);
  const [branchId, setBranchId] = useState<string>(collaborator.branch?.id ?? "");

  const activeBranches = branches.filter(
    (b) => b.active || b.id === collaborator.branch?.id
  );

  const resetState = () => {
    setSelectedIds(new Set(initialSpecialtyIds));
    setBranchId(collaborator.branch?.id ?? "");
    setServerError(null);
  };

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const submit = () => {
    setServerError(null);
    const payload: UpdateUserRequest = {
      specialtyIds: Array.from(selectedIds),
      branchId: branchId || null,
    };
    startTransition(async () => {
      const result = await updateCollaboratorAction(collaborator.id, payload);
      if (!result.ok) {
        setServerError(result.message ?? "Error.");
        return;
      }
      toast.success("Colaborador actualizado");
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) resetState();
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
        >
          <Pencil className="h-3.5 w-3.5" />
          Editar
        </button>
      </DialogTrigger>
      <DialogContent size="md" {...blockOutsideClose} onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>
            {collaborator.firstName} {collaborator.lastNamePaternal}
            {collaborator.lastNameMaternal ? ` ${collaborator.lastNameMaternal}` : ""}
          </DialogTitle>
          <DialogDescription>
            {collaborator.documentType.code} · {collaborator.documentNumber} · {collaborator.role.name}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Sede asignada</Label>
            <Select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              disabled={isPending}
            >
              <option value="">Sin sede asignada</option>
              {activeBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                  {!b.active ? " (inactiva)" : ""}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Especialidades</Label>
            {specialties.length === 0 ? (
              <p className="text-xs text-muted-foreground">Sin especialidades registradas.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {specialties.map((s) => {
                  const checked = selectedIds.has(s.id);
                  return (
                    <label
                      key={s.id}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-md border border-border/60 bg-card/50 px-3 py-2 text-sm transition-colors",
                        checked && "border-primary/60 bg-accent/40",
                        isPending && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(s.id)}
                        disabled={isPending}
                        className="h-4 w-4 rounded border-input text-primary focus:ring-primary"
                      />
                      <span>{s.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              {selectedIds.size} seleccionada(s)
            </p>
          </div>

          {serverError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </div>
          )}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="ghost" disabled={isPending}>
              Cancelar
            </Button>
          </DialogClose>
          <Button type="button" onClick={submit} disabled={isPending}>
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
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
