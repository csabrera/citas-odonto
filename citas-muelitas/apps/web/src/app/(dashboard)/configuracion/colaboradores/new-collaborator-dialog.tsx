"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Save, UserPlus } from "lucide-react";
import type {
  BranchDto,
  CreateUserRequest,
  DocumentTypeDto,
  SpecialtyDto,
} from "@muelitas/shared-types";
import {
  getDocumentFormat,
  validateDocumentNumber,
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
import {
  registerAlphaNumeric,
  registerNumeric,
  registerUppercase,
} from "@/lib/form-utils";
import { cn } from "@/lib/utils";
import { createCollaboratorAction } from "./actions";

const blockOutsideClose = {
  onPointerDownOutside: (e: Event) => e.preventDefault(),
  onInteractOutside: (e: Event) => e.preventDefault(),
  onEscapeKeyDown: (e: KeyboardEvent) => e.preventDefault(),
};

const schema = z.object({
  documentTypeCode: z.string().min(1),
  documentNumber: z
    .string()
    .min(4, "Mínimo 4 caracteres")
    .max(20, "Máximo 20 caracteres"),
  firstName: z.string().min(2, "Requerido"),
  lastNamePaternal: z.string().min(2, "Requerido"),
  lastNameMaternal: z.string().optional().or(z.literal("")),
  email: z.string().email("Email inválido").max(120).optional().or(z.literal("")),
  branchId: z.string().optional().or(z.literal("")),
});
type FormValues = z.infer<typeof schema>;

export function NewCollaboratorButton({
  documentTypes,
  specialties,
  branches,
}: {
  documentTypes: DocumentTypeDto[];
  specialties: SpecialtyDto[];
  branches: BranchDto[];
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [selectedSpecialties, setSelectedSpecialties] = useState<Set<string>>(new Set());
  const router = useRouter();

  const activeBranches = branches.filter((b) => b.active);
  const defaultValues = useMemo<FormValues>(
    () => ({
      documentTypeCode: documentTypes[0]?.code ?? "DNI",
      documentNumber: "",
      firstName: "",
      lastNamePaternal: "",
      lastNameMaternal: "",
      email: "",
      branchId: activeBranches[0]?.id ?? "",
    }),
    [documentTypes, activeBranches]
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues,
  });

  const documentTypeCode = watch("documentTypeCode");
  const documentNumber = watch("documentNumber");
  const format = useMemo(() => getDocumentFormat(documentTypeCode), [documentTypeCode]);

  const docRegister =
    format.inputMode === "numeric"
      ? registerNumeric(register, "documentNumber", format.maxLength)
      : registerAlphaNumeric(register, "documentNumber", format.maxLength);

  const toggleSpecialty = (id: string) => {
    setSelectedSpecialties((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const resetAll = () => {
    reset(defaultValues);
    setSelectedSpecialties(new Set());
    setServerError(null);
  };

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    const check = validateDocumentNumber(values.documentTypeCode, values.documentNumber);
    if (!check.ok) {
      setError("documentNumber", { message: check.message });
      return;
    }
    setValue("documentNumber", check.normalized);

    const payload: Omit<CreateUserRequest, "roleCode"> = {
      documentTypeCode: values.documentTypeCode,
      documentNumber: check.normalized,
      firstName: values.firstName.trim().toUpperCase(),
      lastNamePaternal: values.lastNamePaternal.trim().toUpperCase(),
      lastNameMaternal:
        values.lastNameMaternal && values.lastNameMaternal.trim().length > 0
          ? values.lastNameMaternal.trim().toUpperCase()
          : null,
      email:
        values.email && values.email.trim().length > 0
          ? values.email.trim().toLowerCase()
          : null,
      branchId: values.branchId && values.branchId.length > 0 ? values.branchId : null,
      specialtyIds: Array.from(selectedSpecialties),
    };

    startTransition(async () => {
      const result = await createCollaboratorAction(payload);
      if (!result.ok) {
        setServerError(result.message ?? "Error.");
        return;
      }
      toast.success("Colaborador registrado");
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
        if (!next) resetAll();
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="mr-2 h-4 w-4" />
          Nuevo colaborador
        </Button>
      </DialogTrigger>
      <DialogContent size="lg" {...blockOutsideClose} onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Nuevo colaborador</DialogTitle>
          <DialogDescription>
            Se registra como dentista con su especialidad. La contraseña inicial será el número de documento (
            <span className="font-mono text-foreground/80">{documentNumber || "…"}</span>
            ) y deberá cambiarla en su primer ingreso.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Tipo de documento</Label>
              <Select
                {...register("documentTypeCode", {
                  onChange: () => setValue("documentNumber", ""),
                })}
                disabled={isPending}
              >
                {documentTypes.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.code} — {t.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Número de documento</Label>
              <Input
                {...docRegister}
                disabled={isPending}
                placeholder={format.example}
                inputMode={format.inputMode}
                maxLength={format.maxLength}
                autoComplete="off"
                className="tabular-nums"
              />
              {errors.documentNumber && (
                <p className="text-xs text-destructive">{errors.documentNumber.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Nombres</Label>
              <Input
                {...registerUppercase(register, "firstName")}
                disabled={isPending}
                maxLength={80}
                className="uppercase"
                autoComplete="off"
              />
              {errors.firstName && (
                <p className="text-xs text-destructive">{errors.firstName.message}</p>
              )}
            </div>
            <div />
            <div className="space-y-1.5">
              <Label>Apellido paterno</Label>
              <Input
                {...registerUppercase(register, "lastNamePaternal")}
                disabled={isPending}
                maxLength={80}
                className="uppercase"
                autoComplete="off"
              />
              {errors.lastNamePaternal && (
                <p className="text-xs text-destructive">{errors.lastNamePaternal.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Apellido materno (opcional)</Label>
              <Input
                {...registerUppercase(register, "lastNameMaternal")}
                disabled={isPending}
                maxLength={80}
                className="uppercase"
                autoComplete="off"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Email (opcional)</Label>
              <Input
                type="email"
                {...register("email")}
                disabled={isPending}
                maxLength={120}
                autoComplete="off"
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Sede asignada</Label>
              <Select {...register("branchId")} disabled={isPending}>
                <option value="">Sin sede asignada</option>
                {activeBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Especialidades</Label>
            {specialties.length === 0 ? (
              <p className="text-xs text-muted-foreground">Sin especialidades registradas.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {specialties.map((s) => {
                  const checked = selectedSpecialties.has(s.id);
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
                        onChange={() => toggleSpecialty(s.id)}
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
              {selectedSpecialties.size} seleccionada(s)
            </p>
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
                  Registrando…
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Registrar colaborador
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
