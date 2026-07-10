"use client";

import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, ArrowRight, Loader2 } from "lucide-react";
import type { DocumentTypeDto } from "@muelitas/shared-types";
import {
  getDocumentFormat,
  validateDocumentNumber,
} from "@muelitas/shared-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { registerAlphaNumeric, registerNumeric } from "@/lib/form-utils";
import { loginAction } from "./actions";

const schema = z.object({
  documentTypeCode: z.string().min(1, "Selecciona un tipo de documento"),
  documentNumber: z.string().min(1, "Requerido"),
  password: z.string().min(6, "Mínimo 6 caracteres"),
});

type FormValues = z.infer<typeof schema>;

interface LoginFormProps {
  documentTypes: DocumentTypeDto[];
}

export function LoginForm({ documentTypes }: LoginFormProps) {
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const defaultDocumentTypeCode =
    documentTypes.find((t) => t.code === "DNI")?.code ??
    documentTypes[0]?.code ??
    "";

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      documentTypeCode: defaultDocumentTypeCode,
      documentNumber: "",
      password: "",
    },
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
    startTransition(async () => {
      const result = await loginAction({
        documentTypeCode: values.documentTypeCode,
        documentNumber: check.normalized,
        password: values.password,
      });
      if (result && !result.ok) setServerError(result.message ?? "No se pudo iniciar sesión.");
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div className="grid grid-cols-[minmax(0,120px)_1fr] gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="documentTypeCode" className="eyebrow">
            Tipo
          </Label>
          <Select
            id="documentTypeCode"
            {...register("documentTypeCode", {
              onChange: () => setValue("documentNumber", ""),
            })}
            disabled={isPending}
          >
            {documentTypes.map((t) => (
              <option key={t.code} value={t.code}>
                {t.code}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="documentNumber" className="eyebrow">
            Documento
          </Label>
          <Input
            id="documentNumber"
            autoComplete="username"
            inputMode={format.inputMode}
            maxLength={format.maxLength}
            placeholder={format.example || "Número"}
            aria-invalid={errors.documentNumber ? "true" : "false"}
            disabled={isPending}
            className="num"
            {...docRegister}
          />
          {errors.documentNumber && (
            <p className="text-xs text-destructive">{errors.documentNumber.message}</p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password" className="eyebrow">
          Contraseña
        </Label>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••"
            aria-invalid={errors.password ? "true" : "false"}
            disabled={isPending}
            className="pr-10"
            {...register("password")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground"
            aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            tabIndex={-1}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
      </div>

      {serverError && (
        <div
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          {serverError}
        </div>
      )}

      <Button type="submit" className="group h-11 w-full justify-between px-4" disabled={isPending}>
        <span>{isPending ? "Ingresando…" : "Iniciar sesión"}</span>
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        )}
      </Button>
    </form>
  );
}
