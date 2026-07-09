"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Pencil, Plus, Save, ShieldCheck, ShieldOff } from "lucide-react";
import type { ServiceCategoryDto } from "@muelitas/shared-types";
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
import { registerUppercase } from "@/lib/form-utils";
import { createCategoryAction, updateCategoryAction } from "./actions";

const blockOutsideClose = {
  onPointerDownOutside: (e: Event) => e.preventDefault(),
  onInteractOutside: (e: Event) => e.preventDefault(),
  onEscapeKeyDown: (e: KeyboardEvent) => e.preventDefault(),
};

const schema = z.object({
  name: z.string().min(2, "Requerido").max(80),
});
type FormValues = z.infer<typeof schema>;

export function NewCategoryButton() {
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
    defaultValues: { name: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await createCategoryAction({ name: values.name.trim() });
      if (!result.ok) {
        setServerError(result.message ?? "Error.");
        return;
      }
      toast.success("Categoría creada");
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
          Nueva categoría
        </Button>
      </DialogTrigger>
      <DialogContent size="sm" {...blockOutsideClose} onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Nueva categoría</DialogTitle>
          <DialogDescription>Nombre visible en el catálogo de servicios.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label>Nombre</Label>
            <Input
              {...registerUppercase(register, "name")}
              placeholder="PREVENTIVA"
              disabled={isPending}
              className="uppercase"
              maxLength={80}
              autoComplete="off"
              autoFocus
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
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
                  Crear
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditCategoryButton({ category }: { category: ServiceCategoryDto }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const router = useRouter();

  const defaultValues = useMemo<FormValues>(() => ({ name: category.name }), [category]);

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
      const result = await updateCategoryAction(category.id, { name: values.name.trim() });
      if (result.ok) {
        toast.success("Categoría actualizada");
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
      const result = await updateCategoryAction(category.id, { active: !category.active });
      if (result.ok) {
        toast.success(category.active ? "Categoría desactivada" : "Categoría reactivada");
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
      <DialogContent size="sm" {...blockOutsideClose} onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Editar categoría</DialogTitle>
          <DialogDescription>
            {category.serviceCount ?? 0} servicio(s) asignados.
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
              variant={category.active ? "outline" : "secondary"}
              size="sm"
              onClick={toggleActive}
              disabled={isPending}
            >
              {category.active ? (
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
