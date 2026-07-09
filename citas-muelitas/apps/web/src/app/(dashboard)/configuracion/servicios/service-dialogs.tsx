"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Pencil, Plus, Save } from "lucide-react";
import type {
  ServiceCategoryDto,
  ServiceSummaryDto,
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
import { registerUppercase } from "@/lib/form-utils";
import { createServiceAction, updateServiceAction } from "./actions";

const blockOutsideClose = {
  onPointerDownOutside: (e: Event) => e.preventDefault(),
  onInteractOutside: (e: Event) => e.preventDefault(),
  onEscapeKeyDown: (e: KeyboardEvent) => e.preventDefault(),
};

const schema = z.object({
  name: z.string().min(2, "Requerido").max(120),
  description: z.string().max(500).optional().or(z.literal("")),
  categoryId: z.string().min(1, "Selecciona una categoría"),
  estimatedDurationMinutes: z
    .number({ invalid_type_error: "Ingresa minutos" })
    .int()
    .min(5, "Mínimo 5 min")
    .max(600, "Máximo 600 min"),
  basePrice: z
    .string()
    .refine(
      (v) => /^\d{1,6}(\.\d{1,2})?$/.test(v),
      "Formato inválido (usa punto, hasta 2 decimales)"
    ),
});
type FormValues = z.infer<typeof schema>;

const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120, 150, 180];

export function NewServiceButton({
  categories,
}: {
  categories: ServiceCategoryDto[];
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const router = useRouter();
  const activeCategories = categories.filter((c) => c.active);

  const defaultValues = useMemo<FormValues>(
    () => ({
      name: "",
      description: "",
      categoryId: activeCategories[0]?.id ?? "",
      estimatedDurationMinutes: 30,
      basePrice: "",
    }),
    [activeCategories]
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
    setServerError(null);
    startTransition(async () => {
      const result = await createServiceAction({
        name: values.name.trim(),
        description: values.description ? values.description.trim() : null,
        categoryId: values.categoryId,
        estimatedDurationMinutes: values.estimatedDurationMinutes,
        basePrice: values.basePrice,
      });
      if (!result.ok) {
        setServerError(result.message ?? "Error.");
        return;
      }
      toast.success("Servicio creado");
      reset(defaultValues);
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
          reset(defaultValues);
          setServerError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Nuevo servicio
        </Button>
      </DialogTrigger>
      <DialogContent size="lg" {...blockOutsideClose} onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Nuevo servicio</DialogTitle>
          <DialogDescription>Precio base en soles (S/).</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Nombre" error={errors.name?.message}>
                <Input
                  {...registerUppercase(register, "name")}
                  placeholder="LIMPIEZA DENTAL"
                  disabled={isPending}
                  className="uppercase"
                  maxLength={120}
                  autoFocus
                />
              </Field>
            </div>
            <Field label="Categoría" error={errors.categoryId?.message}>
              <Select {...register("categoryId")} disabled={isPending}>
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Duración estimada" error={errors.estimatedDurationMinutes?.message}>
              <Select
                {...register("estimatedDurationMinutes", { valueAsNumber: true })}
                disabled={isPending}
              >
                {DURATION_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Precio base (S/)" error={errors.basePrice?.message}>
              <Input
                {...register("basePrice")}
                placeholder="120.00"
                disabled={isPending}
                inputMode="decimal"
                className="tabular-nums"
                maxLength={10}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Descripción (opcional)" error={errors.description?.message}>
                <textarea
                  {...register("description")}
                  disabled={isPending}
                  maxLength={500}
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
                  Creando…
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Crear servicio
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditServiceButton({
  service,
  categories,
}: {
  service: ServiceSummaryDto;
  categories: ServiceCategoryDto[];
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const router = useRouter();
  const activeCategories = categories.filter((c) => c.active || c.id === service.category.id);

  const defaultValues = useMemo<FormValues>(
    () => ({
      name: service.name,
      description: service.description ?? "",
      categoryId: service.category.id,
      estimatedDurationMinutes: service.estimatedDurationMinutes,
      basePrice: service.basePrice,
    }),
    [service]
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
      const result = await updateServiceAction(service.id, {
        name: values.name.trim(),
        description: values.description ? values.description.trim() : null,
        categoryId: values.categoryId,
        estimatedDurationMinutes: values.estimatedDurationMinutes,
        basePrice: values.basePrice,
      });
      if (result.ok) {
        toast.success("Servicio actualizado");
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
      const result = await updateServiceAction(service.id, { active: !service.active });
      if (result.ok) {
        toast.success(service.active ? "Servicio desactivado" : "Servicio reactivado");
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
      <DialogContent size="lg" {...blockOutsideClose} onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Editar servicio</DialogTitle>
          <DialogDescription>{service.category.name}</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Nombre" error={errors.name?.message}>
                <Input
                  {...registerUppercase(register, "name")}
                  disabled={isPending}
                  className="uppercase"
                  maxLength={120}
                />
              </Field>
            </div>
            <Field label="Categoría" error={errors.categoryId?.message}>
              <Select {...register("categoryId")} disabled={isPending}>
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Descripción">
                <textarea
                  {...register("description")}
                  disabled={isPending}
                  maxLength={500}
                  rows={2}
                  className="flex w-full rounded-md border border-input bg-background/60 px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                />
              </Field>
            </div>
            <Field label="Duración estimada" error={errors.estimatedDurationMinutes?.message}>
              <Select
                {...register("estimatedDurationMinutes", { valueAsNumber: true })}
                disabled={isPending}
              >
                {DURATION_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Precio base (S/)" error={errors.basePrice?.message}>
              <Input
                {...register("basePrice")}
                disabled={isPending}
                inputMode="decimal"
                className="tabular-nums"
                maxLength={10}
              />
            </Field>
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
              variant={service.active ? "outline" : "secondary"}
              onClick={toggleActive}
              disabled={isPending}
            >
              {service.active ? "Desactivar" : "Reactivar"}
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
