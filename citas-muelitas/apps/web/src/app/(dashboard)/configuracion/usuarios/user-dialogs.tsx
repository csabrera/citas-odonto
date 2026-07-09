"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Pencil, Save, UserPlus, KeyRound, ShieldOff, ShieldCheck } from "lucide-react";
import type {
  BranchDto,
  CreateUserRequest,
  DocumentTypeDto,
  RoleDto,
  UpdateUserRequest,
  UserSummaryDto,
} from "@muelitas/shared-types";
import {
  getDocumentFormat,
  normalizeDocumentNumber,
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
import {
  createUserAction,
  resetPasswordAction,
  updateUserAction,
} from "./actions";

const blockOutsideClose = {
  onPointerDownOutside: (e: Event) => e.preventDefault(),
  onInteractOutside: (e: Event) => e.preventDefault(),
  onEscapeKeyDown: (e: KeyboardEvent) => e.preventDefault(),
};

const createSchema = z.object({
  documentTypeCode: z.string().min(1),
  documentNumber: z.string().min(1, "Requerido"),
  firstName: z.string().min(2, "Requerido"),
  lastNamePaternal: z.string().min(2, "Requerido"),
  lastNameMaternal: z.string().optional().or(z.literal("")),
  email: z.string().email("Email inválido").max(120).optional().or(z.literal("")),
  roleCode: z.string().min(1),
  branchId: z.string().optional().or(z.literal("")),
});
type CreateFormValues = z.infer<typeof createSchema>;

const editSchema = z.object({
  firstName: z.string().min(2),
  lastNamePaternal: z.string().min(2),
  lastNameMaternal: z.string().optional().or(z.literal("")),
  email: z.string().email().max(120).optional().or(z.literal("")),
  roleCode: z.string().min(1),
  branchId: z.string().optional().or(z.literal("")),
});
type EditFormValues = z.infer<typeof editSchema>;

export function NewUserButton({
  documentTypes,
  roles,
  branches,
}: {
  documentTypes: DocumentTypeDto[];
  roles: RoleDto[];
  branches: BranchDto[];
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const router = useRouter();

  const defaultValues = useMemo<CreateFormValues>(
    () => ({
      documentTypeCode: documentTypes[0]?.code ?? "DNI",
      documentNumber: "",
      firstName: "",
      lastNamePaternal: "",
      lastNameMaternal: "",
      email: "",
      roleCode: roles.find((r) => r.code !== "ADMIN")?.code ?? roles[0]?.code ?? "",
      branchId: branches[0]?.id ?? "",
    }),
    [documentTypes, roles, branches]
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<CreateFormValues>({
    resolver: zodResolver(createSchema),
    defaultValues,
  });

  const documentTypeCode = watch("documentTypeCode");
  const documentNumber = watch("documentNumber");
  const format = useMemo(() => getDocumentFormat(documentTypeCode), [documentTypeCode]);

  const docRegister =
    format.inputMode === "numeric"
      ? registerNumeric(register, "documentNumber", format.maxLength)
      : registerAlphaNumeric(register, "documentNumber", format.maxLength);

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    const check = validateDocumentNumber(values.documentTypeCode, values.documentNumber);
    if (!check.ok) {
      setError("documentNumber", { message: check.message });
      return;
    }
    const normalized = check.normalized;
    setValue("documentNumber", normalized);

    const payload: CreateUserRequest = {
      documentTypeCode: values.documentTypeCode,
      documentNumber: normalized,
      firstName: values.firstName.trim().toUpperCase(),
      lastNamePaternal: values.lastNamePaternal.trim().toUpperCase(),
      lastNameMaternal:
        values.lastNameMaternal && values.lastNameMaternal.trim().length > 0
          ? values.lastNameMaternal.trim().toUpperCase()
          : null,
      email:
        values.email && values.email.trim().length > 0 ? values.email.trim().toLowerCase() : null,
      roleCode: values.roleCode,
      branchId: values.branchId && values.branchId.length > 0 ? values.branchId : null,
    };
    startTransition(async () => {
      const result = await createUserAction(payload);
      if (!result.ok) {
        setServerError(result.message ?? "Error al crear el usuario.");
        return;
      }
      toast.success("Usuario creado");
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
          <UserPlus className="mr-2 h-4 w-4" />
          Nuevo usuario
        </Button>
      </DialogTrigger>
      <DialogContent size="lg" {...blockOutsideClose} onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Nuevo usuario</DialogTitle>
          <DialogDescription>
            Contraseña inicial = número de documento (
            <span className="font-mono text-foreground/80">
              {documentNumber || format.example || "…"}
            </span>
            ). El usuario deberá cambiarla en su primer ingreso.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tipo de documento" error={errors.documentTypeCode?.message}>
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
            </Field>
            <Field label="Número de documento" error={errors.documentNumber?.message}>
              <Input
                {...docRegister}
                disabled={isPending}
                placeholder={format.example}
                inputMode={format.inputMode}
                maxLength={format.maxLength}
                autoComplete="off"
                className="tabular-nums"
              />
              <p className="text-[11px] text-muted-foreground">
                {format.inputMode === "numeric"
                  ? `Solo dígitos, ${format.maxLength} caracteres.`
                  : `Entre ${format.minLength} y ${format.maxLength} caracteres alfanuméricos.`}
              </p>
            </Field>
            <Field label="Nombres" error={errors.firstName?.message}>
              <Input
                {...registerUppercase(register, "firstName")}
                disabled={isPending}
                maxLength={80}
                autoComplete="off"
                className="uppercase"
              />
            </Field>
            <div />
            <Field label="Apellido paterno" error={errors.lastNamePaternal?.message}>
              <Input
                {...registerUppercase(register, "lastNamePaternal")}
                disabled={isPending}
                maxLength={80}
                autoComplete="off"
                className="uppercase"
              />
            </Field>
            <Field label="Apellido materno (opcional)" error={errors.lastNameMaternal?.message}>
              <Input
                {...registerUppercase(register, "lastNameMaternal")}
                disabled={isPending}
                maxLength={80}
                autoComplete="off"
                className="uppercase"
              />
            </Field>
            <Field label="Email (opcional)" error={errors.email?.message}>
              <Input
                type="email"
                {...register("email")}
                disabled={isPending}
                maxLength={120}
                autoComplete="off"
              />
            </Field>
            <Field label="Rol" error={errors.roleCode?.message}>
              <Select {...register("roleCode")} disabled={isPending}>
                {roles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Sede">
              <Select {...register("branchId")} disabled={isPending}>
                <option value="">Sin sede asignada</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </Field>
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
                  Crear usuario
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditUserButton({
  user,
  roles,
  branches,
  currentUserId,
}: {
  user: UserSummaryDto;
  roles: RoleDto[];
  branches: BranchDto[];
  currentUserId: string;
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const router = useRouter();

  const isSelf = user.id === currentUserId;

  const defaultValues = useMemo<EditFormValues>(
    () => ({
      firstName: user.firstName,
      lastNamePaternal: user.lastNamePaternal,
      lastNameMaternal: user.lastNameMaternal ?? "",
      email: user.email ?? "",
      roleCode: user.role.code,
      branchId: user.branch?.id ?? "",
    }),
    [user]
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EditFormValues>({
    resolver: zodResolver(editSchema),
    defaultValues,
  });

  const submit = handleSubmit((values) => {
    setFeedback(null);
    const payload: UpdateUserRequest = {
      firstName: values.firstName.trim().toUpperCase(),
      lastNamePaternal: values.lastNamePaternal.trim().toUpperCase(),
      lastNameMaternal:
        values.lastNameMaternal && values.lastNameMaternal.trim().length > 0
          ? values.lastNameMaternal.trim().toUpperCase()
          : null,
      email:
        values.email && values.email.trim().length > 0 ? values.email.trim().toLowerCase() : null,
      roleCode: values.roleCode,
      branchId: values.branchId && values.branchId.length > 0 ? values.branchId : null,
    };
    startTransition(async () => {
      const result = await updateUserAction(user.id, payload);
      if (result.ok) {
        toast.success("Datos actualizados");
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
      const result = await updateUserAction(user.id, { active: !user.active });
      if (result.ok) {
        toast.success(user.active ? "Usuario desactivado" : "Usuario reactivado");
        setOpen(false);
        router.refresh();
      } else {
        setFeedback({ ok: false, message: result.message ?? "Error." });
      }
    });
  };

  const resetPassword = () => {
    setFeedback(null);
    startTransition(async () => {
      const result = await resetPasswordAction(user.id);
      if (result.ok) {
        toast.success(
          `Clave reseteada al documento ${normalizeDocumentNumber(
            user.documentType.code,
            user.documentNumber
          )}. Sesiones cerradas.`
        );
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
          <DialogTitle>
            {user.firstName} {user.lastNamePaternal}
            {user.lastNameMaternal ? ` ${user.lastNameMaternal}` : ""}
          </DialogTitle>
          <DialogDescription>
            {user.documentType.code} · {user.documentNumber} — {user.role.name}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombres" error={errors.firstName?.message}>
              <Input
                {...registerUppercase(register, "firstName")}
                disabled={isPending}
                maxLength={80}
                className="uppercase"
                autoComplete="off"
              />
            </Field>
            <div />
            <Field label="Apellido paterno" error={errors.lastNamePaternal?.message}>
              <Input
                {...registerUppercase(register, "lastNamePaternal")}
                disabled={isPending}
                maxLength={80}
                className="uppercase"
                autoComplete="off"
              />
            </Field>
            <Field label="Apellido materno" error={errors.lastNameMaternal?.message}>
              <Input
                {...registerUppercase(register, "lastNameMaternal")}
                disabled={isPending}
                maxLength={80}
                className="uppercase"
                autoComplete="off"
              />
            </Field>
            <Field label="Email" error={errors.email?.message}>
              <Input
                type="email"
                {...register("email")}
                disabled={isPending}
                maxLength={120}
                autoComplete="off"
              />
            </Field>
            <Field label="Rol" error={errors.roleCode?.message}>
              <Select {...register("roleCode")} disabled={isPending}>
                {roles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Sede">
              <Select {...register("branchId")} disabled={isPending}>
                <option value="">Sin sede asignada</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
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

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={resetPassword}
                disabled={isPending}
              >
                <KeyRound className="mr-2 h-4 w-4" />
                Resetear clave a DNI
              </Button>
              <Button
                type="button"
                variant={user.active ? "outline" : "secondary"}
                onClick={toggleActive}
                disabled={isPending || isSelf}
                title={isSelf ? "No puedes desactivarte a ti mismo" : undefined}
              >
                {user.active ? (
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
            </div>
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
