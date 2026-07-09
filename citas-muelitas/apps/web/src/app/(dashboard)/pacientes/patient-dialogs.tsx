"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Pencil, Save, UserPlus } from "lucide-react";
import type {
  BranchDto,
  CreatePatientRequest,
  DocumentTypeDto,
  PatientSummaryDto,
  UpdatePatientRequest,
} from "@muelitas/shared-types";
import {
  getDocumentFormat,
  validateDocumentNumber,
  validatePeruMobile,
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
import { createPatientAction, updatePatientAction } from "./actions";

const blockOutsideClose = {
  onPointerDownOutside: (e: Event) => e.preventDefault(),
  onInteractOutside: (e: Event) => e.preventDefault(),
  onEscapeKeyDown: (e: KeyboardEvent) => e.preventDefault(),
};

const optionalPhone = z
  .string()
  .optional()
  .or(z.literal(""))
  .refine(
    (v) => !v || validatePeruMobile(v).ok,
    "Celular peruano de 9 dígitos que empiece con 9"
  );

const optionalEmail = z
  .string()
  .email("Email inválido")
  .max(120)
  .optional()
  .or(z.literal(""));

const createSchema = z.object({
  documentTypeCode: z.string().min(1),
  documentNumber: z.string().min(1, "Requerido"),
  firstName: z.string().min(2, "Requerido"),
  lastNamePaternal: z.string().min(2, "Requerido"),
  lastNameMaternal: z.string().optional().or(z.literal("")),
  birthDate: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine((v) => !v || new Date(v).getTime() <= Date.now(), "No puede ser futura"),
  gender: z.enum(["M", "F", "O", ""]).optional(),
  phone: optionalPhone,
  email: optionalEmail,
  address: z.string().optional().or(z.literal("")),
  emergencyContactName: z.string().optional().or(z.literal("")),
  emergencyContactPhone: optionalPhone,
  notes: z.string().optional().or(z.literal("")),
  branchId: z.string().optional().or(z.literal("")),
});
type CreateFormValues = z.infer<typeof createSchema>;

const editSchema = createSchema
  .omit({ documentTypeCode: true, documentNumber: true })
  .extend({ active: z.boolean().optional() });
type EditFormValues = z.infer<typeof editSchema>;

export function NewPatientButton({
  documentTypes,
  branches,
  defaultBranchId,
}: {
  documentTypes: DocumentTypeDto[];
  branches: BranchDto[];
  defaultBranchId: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const router = useRouter();
  const activeBranches = branches.filter((b) => b.active);
  const resolvedDefaultBranch =
    (defaultBranchId && activeBranches.find((b) => b.id === defaultBranchId)?.id) ??
    activeBranches[0]?.id ??
    "";

  const defaultValues = useMemo<CreateFormValues>(
    () => ({
      documentTypeCode: documentTypes[0]?.code ?? "DNI",
      documentNumber: "",
      firstName: "",
      lastNamePaternal: "",
      lastNameMaternal: "",
      birthDate: "",
      gender: "",
      phone: "",
      email: "",
      address: "",
      emergencyContactName: "",
      emergencyContactPhone: "",
      notes: "",
      branchId: resolvedDefaultBranch,
    }),
    [documentTypes, resolvedDefaultBranch]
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
    setValue("documentNumber", check.normalized);

    const payload: CreatePatientRequest = {
      documentTypeCode: values.documentTypeCode,
      documentNumber: check.normalized,
      firstName: values.firstName.trim().toUpperCase(),
      lastNamePaternal: values.lastNamePaternal.trim().toUpperCase(),
      lastNameMaternal: nonEmptyUpper(values.lastNameMaternal),
      birthDate: values.birthDate ? values.birthDate : null,
      gender: (values.gender ?? "") === "" ? null : (values.gender as "M" | "F" | "O"),
      phone: values.phone ? values.phone.trim() : null,
      email: values.email ? values.email.trim().toLowerCase() : null,
      address: nonEmpty(values.address),
      emergencyContactName: nonEmptyUpper(values.emergencyContactName),
      emergencyContactPhone: values.emergencyContactPhone
        ? values.emergencyContactPhone.trim()
        : null,
      notes: nonEmpty(values.notes),
      branchId: values.branchId && values.branchId.length > 0 ? values.branchId : null,
    };

    startTransition(async () => {
      const result = await createPatientAction(payload);
      if (!result.ok) {
        setServerError(result.message ?? "Error al crear el paciente.");
        return;
      }
      toast.success("Paciente registrado");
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
          Nuevo paciente
        </Button>
      </DialogTrigger>
      <DialogContent size="lg" {...blockOutsideClose} onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Nuevo paciente</DialogTitle>
          <DialogDescription>
            Ingresa los datos básicos. Historia clínica y odontograma se agregarán después.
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
            </Field>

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

            <Field label="Fecha de nacimiento" error={errors.birthDate?.message}>
              <Input type="date" {...register("birthDate")} disabled={isPending} max={todayIso()} />
            </Field>
            <Field label="Género">
              <Select {...register("gender")} disabled={isPending}>
                <option value="">Sin especificar</option>
                <option value="F">Femenino</option>
                <option value="M">Masculino</option>
                <option value="O">Otro</option>
              </Select>
            </Field>

            <Field label="Celular (WhatsApp)" error={errors.phone?.message}>
              <Input
                {...registerNumeric(register, "phone", 9)}
                disabled={isPending}
                placeholder="9########"
                inputMode="numeric"
                maxLength={9}
                className="tabular-nums"
              />
            </Field>
            <Field label="Email" error={errors.email?.message}>
              <Input type="email" {...register("email")} disabled={isPending} maxLength={120} />
            </Field>
            <Field label="Sede de registro">
              <Select {...register("branchId")} disabled={isPending}>
                <option value="">Sin sede</option>
                {activeBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div />

            <Field label="Dirección">
              <Input
                {...register("address")}
                disabled={isPending}
                maxLength={200}
                autoComplete="off"
              />
            </Field>
            <Field label="Contacto de emergencia">
              <Input
                {...registerUppercase(register, "emergencyContactName")}
                disabled={isPending}
                maxLength={120}
                className="uppercase"
                autoComplete="off"
                placeholder="Nombre"
              />
            </Field>
            <Field label="Celular contacto emergencia" error={errors.emergencyContactPhone?.message}>
              <Input
                {...registerNumeric(register, "emergencyContactPhone", 9)}
                disabled={isPending}
                placeholder="9########"
                inputMode="numeric"
                maxLength={9}
                className="tabular-nums"
              />
            </Field>

            <div className="sm:col-span-2 space-y-1.5">
              <Label>Notas</Label>
              <textarea
                {...register("notes")}
                disabled={isPending}
                maxLength={1000}
                rows={3}
                className="flex w-full rounded-md border border-input bg-background/60 px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              />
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
                  Registrando…
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Registrar paciente
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditPatientButton({
  patient,
  branches,
}: {
  patient: PatientSummaryDto;
  branches: BranchDto[];
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const router = useRouter();
  const branchOptions = branches.filter(
    (b) => b.active || b.id === patient.branch?.id
  );

  const defaultValues = useMemo<EditFormValues>(
    () => ({
      firstName: patient.firstName,
      lastNamePaternal: patient.lastNamePaternal,
      lastNameMaternal: patient.lastNameMaternal ?? "",
      birthDate: patient.birthDate ? patient.birthDate.slice(0, 10) : "",
      gender: patient.gender ?? "",
      phone: patient.phone ?? "",
      email: "",
      address: "",
      emergencyContactName: "",
      emergencyContactPhone: "",
      notes: "",
      branchId: patient.branch?.id ?? "",
      active: patient.active,
    }),
    [patient]
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<EditFormValues>({
    resolver: zodResolver(editSchema),
    defaultValues,
  });

  const active = watch("active");

  const submit = handleSubmit((values) => {
    setFeedback(null);
    const payload: UpdatePatientRequest = {
      firstName: values.firstName.trim().toUpperCase(),
      lastNamePaternal: values.lastNamePaternal.trim().toUpperCase(),
      lastNameMaternal: nonEmptyUpper(values.lastNameMaternal),
      birthDate: values.birthDate ? values.birthDate : null,
      gender: (values.gender ?? "") === "" ? null : (values.gender as "M" | "F" | "O"),
      phone: values.phone ? values.phone.trim() : null,
      email: values.email ? values.email.trim().toLowerCase() : undefined,
      address: values.address ? values.address.trim() : undefined,
      emergencyContactName: values.emergencyContactName
        ? values.emergencyContactName.trim().toUpperCase()
        : undefined,
      emergencyContactPhone: values.emergencyContactPhone
        ? values.emergencyContactPhone.trim()
        : undefined,
      notes: values.notes ? values.notes.trim() : undefined,
      branchId: values.branchId && values.branchId.length > 0 ? values.branchId : null,
      active: values.active,
    };
    startTransition(async () => {
      const result = await updatePatientAction(patient.id, payload);
      if (result.ok) {
        toast.success("Paciente actualizado");
        setOpen(false);
        router.refresh();
      } else {
        setFeedback({ ok: false, message: result.message ?? "Error." });
      }
    });
  });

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
            {patient.firstName} {patient.lastNamePaternal}
            {patient.lastNameMaternal ? ` ${patient.lastNameMaternal}` : ""}
          </DialogTitle>
          <DialogDescription>
            {patient.documentType.code} · {patient.documentNumber}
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
              />
            </Field>
            <div />
            <Field label="Apellido paterno" error={errors.lastNamePaternal?.message}>
              <Input
                {...registerUppercase(register, "lastNamePaternal")}
                disabled={isPending}
                maxLength={80}
                className="uppercase"
              />
            </Field>
            <Field label="Apellido materno" error={errors.lastNameMaternal?.message}>
              <Input
                {...registerUppercase(register, "lastNameMaternal")}
                disabled={isPending}
                maxLength={80}
                className="uppercase"
              />
            </Field>
            <Field label="Fecha de nacimiento" error={errors.birthDate?.message}>
              <Input type="date" {...register("birthDate")} disabled={isPending} max={todayIso()} />
            </Field>
            <Field label="Género">
              <Select {...register("gender")} disabled={isPending}>
                <option value="">Sin especificar</option>
                <option value="F">Femenino</option>
                <option value="M">Masculino</option>
                <option value="O">Otro</option>
              </Select>
            </Field>
            <Field label="Celular (WhatsApp)" error={errors.phone?.message}>
              <Input
                {...registerNumeric(register, "phone", 9)}
                disabled={isPending}
                inputMode="numeric"
                maxLength={9}
                className="tabular-nums"
              />
            </Field>
            <Field label="Sede">
              <Select {...register("branchId")} disabled={isPending}>
                <option value="">Sin sede</option>
                {branchOptions.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                    {!b.active ? " (inactiva)" : ""}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Estado">
              <Select
                value={active ? "true" : "false"}
                onChange={(e) =>
                  reset({ ...watch(), active: e.target.value === "true" })
                }
                disabled={isPending}
              >
                <option value="true">Activo</option>
                <option value="false">Inactivo</option>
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

          <DialogFooter>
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
          </DialogFooter>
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

function nonEmpty(v: string | undefined | null): string | null {
  if (!v) return null;
  const t = v.trim();
  return t.length === 0 ? null : t;
}

function nonEmptyUpper(v: string | undefined | null): string | null {
  const trimmed = nonEmpty(v);
  return trimmed ? trimmed.toUpperCase() : null;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
