"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { Eye, EyeOff, LogIn, Loader2 } from "lucide-react";
import type { DocumentTypeDto } from "@muelitas/shared-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { loginAction } from "./actions";

const schema = z.object({
  documentTypeCode: z.string().min(1, "Selecciona un tipo de documento"),
  documentNumber: z
    .string()
    .min(4, "Mínimo 4 caracteres")
    .max(20, "Máximo 20 caracteres")
    .regex(/^[A-Za-z0-9-]+$/, "Solo letras, números y guiones"),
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

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      documentTypeCode: documentTypes[0]?.code ?? "",
      documentNumber: "",
      password: "",
    },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await loginAction(values);
      if (!result.ok && result.message) setServerError(result.message);
    });
  });

  return (
    <motion.form
      onSubmit={onSubmit}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="space-y-5"
      noValidate
    >
      <div className="grid grid-cols-[minmax(0,140px)_1fr] gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="documentTypeCode">Tipo</Label>
          <Select id="documentTypeCode" {...register("documentTypeCode")} disabled={isPending}>
            {documentTypes.map((t) => (
              <option key={t.code} value={t.code}>
                {t.code}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="documentNumber">Número de documento</Label>
          <Input
            id="documentNumber"
            autoComplete="username"
            inputMode="numeric"
            placeholder="12345678"
            aria-invalid={errors.documentNumber ? "true" : "false"}
            disabled={isPending}
            {...register("documentNumber")}
          />
          {errors.documentNumber && (
            <p className="text-xs text-destructive">{errors.documentNumber.message}</p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">Contraseña</Label>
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
            className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground transition-colors"
            aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            tabIndex={-1}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
      </div>

      {serverError && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          {serverError}
        </motion.div>
      )}

      <Button type="submit" className="w-full h-11" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Ingresando…
          </>
        ) : (
          <>
            <LogIn className="mr-2 h-4 w-4" />
            Iniciar sesión
          </>
        )}
      </Button>
    </motion.form>
  );
}
