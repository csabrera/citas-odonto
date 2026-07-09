"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Pencil, Plus, Save, ShieldCheck, ShieldOff } from "lucide-react";
import type { BranchSummaryDto } from "@muelitas/shared-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { registerNumeric, registerUppercase } from "@/lib/form-utils";
import { createBranchAction, updateBranchAction } from "./actions";

const blockOutsideClose = {
  onPointerDownOutside: (e: Event) => e.preventDefault(),
  onInteractOutside: (e: Event) => e.preventDefault(),
  onEscapeKeyDown: (e: KeyboardEvent) => e.preventDefault(),
};

const schema = z.object({
  name: z.string().min(2, "Requerido").max(80),
  address: z.string().max(200).optional().or(z.literal("")),
  phone: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine((v) => !v || /^\d{7,15}$/.test(v), "Ingresa entre 7 y 15 dígitos"),
});
type FormValues = z.infer<typeof schema>;

export function NewBranchButton() {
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
    defaultValues: { name: "", address: "", phone: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await createBranchAction({
        name: values.name.trim(),
        address: values.address ? values.address.trim() : null,
        phone: values.phone ? values.phone.trim() : null,
      });
      if (!result.ok) {
        setServerError(result.message ?? "Error.");
        return;
      }
      toast.success("Sede creada");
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
          Nueva sede
        </Button>
      </DialogTrigger>
      <DialogContent size="md" {...blockOutsideClose} onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Nueva sede</DialogTitle>
          <DialogDescription>Local físico donde atiende la clínica.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label>Nombre</Label>
            <Input
              {...registerUppercase(register, "name")}
              placeholder="SEDE PRINCIPAL"
              disabled={isPending}
              className="uppercase"
              maxLength={80}
              autoFocus
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label>Dirección</Label>
            <Input
              {...register("address")}
              placeholder="Av. Ejemplo 123, Lima"
              disabled={isPending}
              maxLength={200}
            />
            {errors.address && (
              <p className="text-xs text-destructive">{errors.address.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Teléfono (opcional)</Label>
            <Input
              {...registerNumeric(register, "phone", 15)}
              placeholder="017001234"
              disabled={isPending}
              inputMode="numeric"
              maxLength={15}
              className="tabular-nums"
            />
            {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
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
                  Creando…
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Crear sede
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditBranchButton({ branch }: { branch: BranchSummaryDto }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const router = useRouter();

  const defaultValues = useMemo<FormValues>(
    () => ({
      name: branch.name,
      address: branch.address ?? "",
      phone: branch.phone ?? "",
    }),
    [branch]
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues,
  });

  const onSubmit = handleSubmit((values) => {
    setFeedback(null);
    startTransition(async () => {
      const result = await updateBranchAction(branch.id, {
        name: values.name.trim(),
        address: values.address ? values.address.trim() : null,
        phone: values.phone ? values.phone.trim() : null,
      });
      if (result.ok) {
        toast.success("Sede actualizada");
        setOpen(false);
        router.refresh();
      } else {
        setFeedback({ ok: false, message: result.message ?? "Error." });
      }
    });
  });

  const toggleActive = () => {
    setFeedback(null);
    startTransition(async () => {
      const result = await updateBranchAction(branch.id, { active: !branch.active });
      if (result.ok) {
        toast.success(branch.active ? "Sede desactivada" : "Sede reactivada");
        setOpen(false);
        router.refresh();
      } else {
        setFeedback({ ok: false, message: result.message ?? "Error." });
      }
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          reset(defaultValues);
          setFeedback(null);
        }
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
          <DialogTitle>Editar sede</DialogTitle>
          <DialogDescription>
            {branch.userCount} usuario(s) asignados
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label>Nombre</Label>
            <Input
              {...registerUppercase(register, "name")}
              disabled={isPending}
              className="uppercase"
              maxLength={80}
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label>Dirección</Label>
            <Input {...register("address")} disabled={isPending} maxLength={200} />
          </div>
          <div className="space-y-1.5">
            <Label>Teléfono</Label>
            <Input
              {...registerNumeric(register, "phone", 15)}
              disabled={isPending}
              inputMode="numeric"
              maxLength={15}
              className="tabular-nums"
            />
            {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
          </div>

          {feedback && (
            <div
              className={
                feedback.ok
                  ? "rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300"
                  : "rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              }
            >
              {feedback.message}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-border/60 pt-4">
            <Button
              type="button"
              variant={branch.active ? "outline" : "secondary"}
              onClick={toggleActive}
              disabled={isPending}
              title={
                branch.active && branch.userCount > 0
                  ? "Reasigna los usuarios antes de desactivar"
                  : undefined
              }
            >
              {branch.active ? (
                <>
                  <ShieldOff className="mr-2 h-4 w-4" />
                  Desactivar
                </>
              ) : (
                <>
                  <ShieldCheck className="mr-2 h-4 w-4" />
                  Reactivar
                </>
              )}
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
