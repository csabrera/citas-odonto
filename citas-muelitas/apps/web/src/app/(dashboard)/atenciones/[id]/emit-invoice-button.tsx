"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileText, Loader2 } from "lucide-react";
import type {
  DiscountType,
  DocumentType,
} from "@muelitas/shared-types";
import { DOCUMENT_TYPE_LABELS } from "@muelitas/shared-types";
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
import { emitInvoiceFromEncounterAction } from "../../comprobantes/actions";

const blockOutsideClose = {
  onPointerDownOutside: (e: Event) => e.preventDefault(),
  onInteractOutside: (e: Event) => e.preventDefault(),
  onEscapeKeyDown: (e: KeyboardEvent) => e.preventDefault(),
};

const DOCS: DocumentType[] = ["RECIBO", "BOLETA", "FACTURA"];

export function EmitInvoiceButton({
  encounterId,
  totalGross,
  trigger,
}: {
  encounterId: string;
  totalGross: string;
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [documentType, setDocumentType] = useState<DocumentType>("RECIBO");
  const [discountType, setDiscountType] = useState<"" | DiscountType>("");
  const [discountValue, setDiscountValue] = useState("");
  const [discountReason, setDiscountReason] = useState("");
  const [notes, setNotes] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const grossNumber = Number(totalGross) || 0;
  const dv = Number(discountValue) || 0;
  const previewDiscount =
    !discountType
      ? 0
      : discountType === "FIXED"
        ? Math.min(dv, grossNumber)
        : Math.round(grossNumber * Math.min(Math.max(dv, 0), 100)) / 100;
  const previewTotal = Math.max(grossNumber - previewDiscount, 0);

  const reset = () => {
    setDocumentType("RECIBO");
    setDiscountType("");
    setDiscountValue("");
    setDiscountReason("");
    setNotes("");
  };

  const submit = () => {
    startTransition(async () => {
      const result = await emitInvoiceFromEncounterAction(encounterId, {
        documentType,
        discountType: discountType || null,
        discountValue: discountType ? discountValue : null,
        discountReason: discountReason.trim() || null,
        notes: notes.trim() || null,
      });
      if (result.ok && result.invoiceId) {
        toast.success("Comprobante emitido");
        setOpen(false);
        reset();
        router.push(`/comprobantes/${result.invoiceId}`);
      } else {
        toast.error(result.message ?? "Error.");
      }
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <FileText className="mr-1 h-4 w-4" />
            Facturar atención
          </Button>
        )}
      </DialogTrigger>
      <DialogContent {...blockOutsideClose}>
        <DialogHeader>
          <DialogTitle>Emitir comprobante</DialogTitle>
          <DialogDescription>
            Total de servicios de la atención: S/ {totalGross}. IGV incluido en el precio.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label>Tipo de comprobante</Label>
            <Select
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value as DocumentType)}
            >
              {DOCS.map((d) => (
                <option key={d} value={d}>
                  {DOCUMENT_TYPE_LABELS[d]}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Descuento</Label>
              <Select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as "" | DiscountType)}
              >
                <option value="">Sin descuento</option>
                <option value="FIXED">Monto fijo (S/)</option>
                <option value="PERCENT">Porcentaje (%)</option>
              </Select>
            </div>
            {discountType && (
              <div className="space-y-1">
                <Label>{discountType === "FIXED" ? "Monto (S/)" : "Porcentaje"}</Label>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder={discountType === "FIXED" ? "0.00" : "0 - 100"}
                />
              </div>
            )}
          </div>

          {discountType && (
            <div className="space-y-1">
              <Label>Motivo del descuento</Label>
              <Input
                value={discountReason}
                onChange={(e) => setDiscountReason(e.target.value)}
                placeholder="Ej. Cliente frecuente"
                maxLength={300}
              />
            </div>
          )}

          <div className="space-y-1">
            <Label>Notas (opcional)</Label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notas del comprobante"
              maxLength={500}
            />
          </div>

          <div className="rounded-md border border-border/60 bg-card/40 p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Bruto servicios</span>
              <span className="tabular-nums">S/ {grossNumber.toFixed(2)}</span>
            </div>
            {previewDiscount > 0 && (
              <div className="flex justify-between text-destructive">
                <span>Descuento</span>
                <span className="tabular-nums">− S/ {previewDiscount.toFixed(2)}</span>
              </div>
            )}
            <div className="mt-1 flex justify-between border-t border-border/60 pt-1 font-semibold">
              <span>Total a cobrar</span>
              <span className="tabular-nums">S/ {previewTotal.toFixed(2)}</span>
            </div>
          </div>
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="ghost">
              Cancelar
            </Button>
          </DialogClose>
          <Button type="button" onClick={submit} disabled={isPending}>
            {isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            Emitir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
