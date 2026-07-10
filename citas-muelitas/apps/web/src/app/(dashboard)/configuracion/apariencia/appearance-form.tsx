"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, RotateCcw, Save } from "lucide-react";
import type { ClinicSettingsDto } from "@muelitas/shared-types";
import {
  DEFAULT_BRAND_HEX,
  DEFAULT_DISPLAY_NAME,
  DEFAULT_PRIMARY_HEX,
  isValidHex,
} from "@muelitas/shared-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { updateClinicSettingsAction } from "./actions";

const PRIMARY_PRESETS = [
  { name: "Indigo", hex: "#3C50E0" },
  { name: "Azul", hex: "#2563EB" },
  { name: "Cielo", hex: "#0EA5E9" },
  { name: "Teal", hex: "#0D9488" },
  { name: "Esmeralda", hex: "#059669" },
  { name: "Violeta", hex: "#7C3AED" },
  { name: "Rosa", hex: "#DB2777" },
  { name: "Naranja", hex: "#EA580C" },
  { name: "Ámbar", hex: "#D97706" },
  { name: "Grafito", hex: "#334155" },
];

const BRAND_PRESETS = [
  { name: "Oro dental", hex: "#C58B34" },
  { name: "Ámbar", hex: "#F59E0B" },
  { name: "Coral", hex: "#F97316" },
  { name: "Menta", hex: "#10B981" },
  { name: "Turquesa", hex: "#14B8A6" },
  { name: "Rosa", hex: "#EC4899" },
];

export function AppearanceForm({ initial }: { initial: ClinicSettingsDto }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [displayName, setDisplayName] = useState(initial.displayName);
  const [primaryColor, setPrimaryColor] = useState(initial.primaryColor);
  const [brandColor, setBrandColor] = useState(initial.brandColor);

  const primaryValid = isValidHex(primaryColor);
  const brandValid = isValidHex(brandColor);
  const nameValid = displayName.trim().length >= 2;
  const canSave = primaryValid && brandValid && nameValid;

  const submit = () => {
    if (!canSave) {
      toast.error("Revisa los valores del formulario");
      return;
    }
    startTransition(async () => {
      const result = await updateClinicSettingsAction({
        displayName: displayName.trim(),
        primaryColor,
        brandColor,
      });
      if (result.ok) {
        toast.success("Apariencia guardada");
        router.refresh();
      } else {
        toast.error(result.message ?? "Error.");
      }
    });
  };

  const resetDefaults = () => {
    setDisplayName(DEFAULT_DISPLAY_NAME);
    setPrimaryColor(DEFAULT_PRIMARY_HEX);
    setBrandColor(DEFAULT_BRAND_HEX);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Form */}
      <Card className="lg:col-span-2">
        <CardContent className="space-y-6 p-6">
          {/* Display name */}
          <div className="space-y-1.5">
            <Label htmlFor="displayName" className="eyebrow">
              Nombre del sistema
            </Label>
            <Input
              id="displayName"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={60}
              className="max-w-md"
              placeholder="Ej. muelitas, mi-clinica, dental-avanza"
            />
            <p className="text-xs text-muted-foreground">
              Aparecerá en el sidebar, el login, y la pestaña del navegador.
              Se mostrará como <span className="display text-foreground">{displayName || "muelitas"}<span className="text-brand">.</span></span>
            </p>
          </div>

          {/* Primary color */}
          <div className="space-y-1.5">
            <Label className="eyebrow">Color primario</Label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                className="h-11 w-14 shrink-0 cursor-pointer rounded-md border border-input bg-background"
              />
              <Input
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                maxLength={7}
                className="num w-32"
                aria-invalid={!primaryValid}
              />
              <div className="flex flex-wrap gap-1.5">
                {PRIMARY_PRESETS.map((p) => (
                  <button
                    key={p.hex}
                    type="button"
                    title={p.name}
                    onClick={() => setPrimaryColor(p.hex)}
                    className={cn(
                      "h-7 w-7 rounded-md border-2 transition-transform hover:scale-110",
                      primaryColor === p.hex
                        ? "border-foreground"
                        : "border-transparent"
                    )}
                    style={{ background: p.hex }}
                  />
                ))}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Se usa en botones, links activos y elementos destacados.
            </p>
          </div>

          {/* Brand color */}
          <div className="space-y-1.5">
            <Label className="eyebrow">Color de acento (brand)</Label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="color"
                value={brandColor}
                onChange={(e) => setBrandColor(e.target.value.toUpperCase())}
                className="h-11 w-14 shrink-0 cursor-pointer rounded-md border border-input bg-background"
              />
              <Input
                value={brandColor}
                onChange={(e) => setBrandColor(e.target.value.toUpperCase())}
                maxLength={7}
                className="num w-32"
                aria-invalid={!brandValid}
              />
              <div className="flex flex-wrap gap-1.5">
                {BRAND_PRESETS.map((p) => (
                  <button
                    key={p.hex}
                    type="button"
                    title={p.name}
                    onClick={() => setBrandColor(p.hex)}
                    className={cn(
                      "h-7 w-7 rounded-md border-2 transition-transform hover:scale-110",
                      brandColor === p.hex
                        ? "border-foreground"
                        : "border-transparent"
                    )}
                    style={{ background: p.hex }}
                  />
                ))}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Acento fino usado en el punto del wordmark, badges, y detalles.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-6">
            <Button
              type="button"
              variant="ghost"
              onClick={resetDefaults}
              disabled={isPending}
            >
              <RotateCcw className="mr-1.5 h-4 w-4" />
              Restablecer a valores por defecto
            </Button>
            <Button type="button" onClick={submit} disabled={!canSave || isPending}>
              {isPending ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-1.5 h-4 w-4" />
              )}
              Guardar cambios
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Preview */}
      <div className="space-y-4">
        <p className="eyebrow">Vista previa</p>
        <PreviewCard
          displayName={displayName}
          primaryHex={primaryValid ? primaryColor : DEFAULT_PRIMARY_HEX}
          brandHex={brandValid ? brandColor : DEFAULT_BRAND_HEX}
        />
        <p className="rounded-md border border-border/60 bg-muted/40 p-3 text-xs text-muted-foreground">
          Al guardar, los cambios se aplican a todo el sistema. Recarga la página
          para verlos en el sidebar y el header.
        </p>
      </div>
    </div>
  );
}

function PreviewCard({
  displayName,
  primaryHex,
  brandHex,
}: {
  displayName: string;
  primaryHex: string;
  brandHex: string;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      {/* Fake topbar */}
      <div
        className="flex items-center justify-between border-b border-border/60 px-4 py-3"
      >
        <span className="display text-base leading-none">
          {displayName || "muelitas"}
          <span style={{ color: brandHex }}>.</span>
        </span>
        <span
          className="grid h-6 w-6 place-items-center rounded-full text-[10px] font-semibold text-white"
          style={{ background: primaryHex }}
        >
          M
        </span>
      </div>
      {/* Body */}
      <div className="space-y-3 p-4">
        <div className="space-y-1">
          <p
            className="text-[10px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: brandHex }}
          >
            Vista previa
          </p>
          <p className="text-sm font-medium">Ejemplo de sección</p>
        </div>
        <button
          type="button"
          className="w-full rounded-md px-3 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
          style={{ background: primaryHex }}
        >
          Acción principal
        </button>
        <div
          className="rounded-md border p-3"
          style={{ borderColor: primaryHex + "40", background: primaryHex + "10" }}
        >
          <p className="text-xs" style={{ color: primaryHex }}>
            Aviso con color primario aplicado.
          </p>
        </div>
        <ul className="space-y-1.5 text-xs">
          <li className="flex items-center gap-2">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: brandHex }}
            />
            Detalle con acento brand
          </li>
          <li className="flex items-center gap-2">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: brandHex }}
            />
            Otro detalle con acento
          </li>
        </ul>
      </div>
    </div>
  );
}
