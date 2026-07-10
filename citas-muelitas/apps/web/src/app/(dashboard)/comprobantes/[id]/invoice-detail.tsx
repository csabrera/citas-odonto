"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus, Trash2, XCircle } from "lucide-react";
import type {
  InvoiceDetailDto,
  MeResponse,
  PaymentMethodDto,
} from "@muelitas/shared-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { PromptDialog } from "@/components/ui/prompt-dialog";
import { cn } from "@/lib/utils";
import {
  addPaymentAction,
  voidInvoiceAction,
  voidPaymentAction,
} from "../actions";

export function InvoiceDetailView({
  invoice,
  paymentMethods,
  me,
}: {
  invoice: InvoiceDetailDto;
  paymentMethods: PaymentMethodDto[];
  me: MeResponse;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [voidInvoiceOpen, setVoidInvoiceOpen] = useState(false);
  const [voidPaymentId, setVoidPaymentId] = useState<string | null>(null);

  const canManage =
    invoice.status === "EMITIDA" &&
    (me.role.code === "ADMIN" || me.role.code === "RECEPCION");
  const canVoidInvoice = me.role.code === "ADMIN" && invoice.status === "EMITIDA";
  const canVoidPayment = me.role.code === "ADMIN";
  const balance = Number(invoice.balance);

  const doVoidInvoice = (reason: string) => {
    startTransition(async () => {
      const result = await voidInvoiceAction(invoice.id, { voidReason: reason });
      if (result.ok) {
        toast.success("Comprobante anulado");
        router.refresh();
      } else {
        toast.error(result.message ?? "Error.");
      }
    });
  };

  const doVoidPayment = (paymentId: string, reason: string) => {
    startTransition(async () => {
      const result = await voidPaymentAction(invoice.id, paymentId, {
        voidReason: reason,
      });
      if (result.ok) {
        toast.success("Pago anulado");
        router.refresh();
      } else {
        toast.error(result.message ?? "Error.");
      }
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Items */}
      <Card className="lg:col-span-2">
        <CardContent className="space-y-4 p-5">
          <h2 className="text-lg font-semibold">Detalle</h2>
          <div className="overflow-x-auto"><table className="w-full min-w-[540px] text-sm">
            <thead className="border-b border-border/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="w-12 px-2 py-2 text-right font-medium">#</th>
                <th className="px-2 py-2 font-medium">Servicio</th>
                <th className="px-2 py-2 text-right font-medium">Cant.</th>
                <th className="px-2 py-2 text-right font-medium">Unitario</th>
                <th className="px-2 py-2 text-right font-medium">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((row, idx) => (
                <tr key={row.id} className="border-b border-border/30 last:border-b-0">
                  <td className="px-2 py-2 text-right tabular-nums text-muted-foreground">
                    {idx + 1}
                  </td>
                  <td className="px-2 py-2">{row.name}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{row.quantity}</td>
                  <td className="px-2 py-2 text-right tabular-nums">S/ {row.unitPrice}</td>
                  <td className="px-2 py-2 text-right tabular-nums">S/ {row.subtotal}</td>
                </tr>
              ))}
            </tbody>
          </table></div>

          <div className="ml-auto w-full max-w-xs space-y-1 text-sm">
            <Totals label="Subtotal (sin IGV)" value={invoice.subtotal} />
            <Totals label="IGV" value={invoice.taxAmount} />
            {Number(invoice.discountAmount) > 0 && (
              <Totals
                label={`Descuento${invoice.discountReason ? ` (${invoice.discountReason})` : ""}`}
                value={`-${invoice.discountAmount}`}
                accent="text-destructive"
              />
            )}
            <div className="flex items-center justify-between border-t border-border/60 pt-1 font-semibold">
              <span>Total</span>
              <span className="tabular-nums">S/ {invoice.total}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Balance + actions */}
      <Card className="lg:col-span-1">
        <CardContent className="space-y-4 p-5">
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Saldo pendiente
            </p>
            <p
              className={cn(
                "mt-1 text-3xl font-semibold tabular-nums",
                balance === 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
              )}
            >
              S/ {invoice.balance}
            </p>
            <p className="text-xs text-muted-foreground">
              Cobrado: S/ {invoice.paidAmount}
            </p>
          </div>

          {canVoidInvoice && (
            <>
              <Button
                type="button"
                variant="destructive"
                className="w-full"
                onClick={() => setVoidInvoiceOpen(true)}
                disabled={isPending}
              >
                <XCircle className="mr-1 h-4 w-4" />
                Anular comprobante
              </Button>
              <PromptDialog
                open={voidInvoiceOpen}
                onOpenChange={setVoidInvoiceOpen}
                title="Anular comprobante"
                description="Indica el motivo. Requiere anular primero los pagos activos."
                fieldLabel="Motivo"
                placeholder="Ej. Duplicado / Error de emisión"
                confirmLabel="Anular"
                destructive
                required
                onConfirm={(reason) => {
                  setVoidInvoiceOpen(false);
                  doVoidInvoice(reason);
                }}
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* Payments */}
      <Card className="lg:col-span-3">
        <CardContent className="space-y-4 p-5">
          <h2 className="text-lg font-semibold">Pagos</h2>

          {canManage && balance > 0 && (
            <AddPaymentForm
              invoiceId={invoice.id}
              balance={balance}
              paymentMethods={paymentMethods}
            />
          )}

          {invoice.payments.length === 0 ? (
            <p className="rounded-md border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground">
              Aún no se han registrado pagos.
            </p>
          ) : (
            <div className="overflow-x-auto"><table className="w-full min-w-[540px] text-sm">
              <thead className="border-b border-border/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="w-12 px-2 py-2 text-right font-medium">#</th>
                  <th className="px-2 py-2 font-medium">Fecha</th>
                  <th className="px-2 py-2 font-medium">Método</th>
                  <th className="px-2 py-2 font-medium">Referencia</th>
                  <th className="px-2 py-2 font-medium">Recibido por</th>
                  <th className="px-2 py-2 text-right font-medium">Monto</th>
                  <th className="px-2 py-2 font-medium">Estado</th>
                  {canVoidPayment && <th className="w-12 px-2 py-2"></th>}
                </tr>
              </thead>
              <tbody>
                {invoice.payments.map((p, idx) => (
                  <tr key={p.id} className="border-b border-border/30 last:border-b-0">
                    <td className="px-2 py-2 text-right tabular-nums text-muted-foreground">
                      {idx + 1}
                    </td>
                    <td className="px-2 py-2 tabular-nums">
                      {new Date(p.receivedAt).toLocaleString("es-PE", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </td>
                    <td className="px-2 py-2">{p.method.name}</td>
                    <td className="px-2 py-2 tabular-nums text-muted-foreground">
                      {p.reference ?? "—"}
                    </td>
                    <td className="px-2 py-2 text-muted-foreground">
                      {p.receivedBy.firstName} {p.receivedBy.lastNamePaternal}
                    </td>
                    <td
                      className={cn(
                        "px-2 py-2 text-right tabular-nums font-medium",
                        p.voidedAt && "line-through text-muted-foreground"
                      )}
                    >
                      S/ {p.amount}
                    </td>
                    <td className="px-2 py-2">
                      {p.voidedAt ? (
                        <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                          Anulado
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                          Activo
                        </span>
                      )}
                    </td>
                    {canVoidPayment && (
                      <td className="px-2 py-2 text-right">
                        {!p.voidedAt && (
                          <button
                            type="button"
                            onClick={() => setVoidPaymentId(p.id)}
                            className="text-muted-foreground hover:text-destructive"
                            aria-label="Anular pago"
                            disabled={isPending}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}

          {voidPaymentId && (
            <PromptDialog
              open={!!voidPaymentId}
              onOpenChange={(o) => !o && setVoidPaymentId(null)}
              title="Anular pago"
              description="Indica el motivo de la reversa. El saldo se recalculará."
              fieldLabel="Motivo"
              placeholder="Ej. Cargo duplicado"
              confirmLabel="Anular pago"
              destructive
              required
              onConfirm={(reason) => {
                const id = voidPaymentId;
                setVoidPaymentId(null);
                if (id) doVoidPayment(id, reason);
              }}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Totals({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between", accent)}>
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">S/ {value}</span>
    </div>
  );
}

function AddPaymentForm({
  invoiceId,
  balance,
  paymentMethods,
}: {
  invoiceId: string;
  balance: number;
  paymentMethods: PaymentMethodDto[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [methodId, setMethodId] = useState(paymentMethods[0]?.id ?? "");
  const [amount, setAmount] = useState(balance.toFixed(2));
  const [reference, setReference] = useState("");

  const method = paymentMethods.find((m) => m.id === methodId);

  const submit = () => {
    startTransition(async () => {
      const result = await addPaymentAction(invoiceId, {
        paymentMethodId: methodId,
        amount,
        reference: reference.trim() || null,
      });
      if (result.ok) {
        toast.success("Pago registrado");
        setAmount("0.00");
        setReference("");
        router.refresh();
      } else {
        toast.error(result.message ?? "Error.");
      }
    });
  };

  return (
    <div className="grid gap-2 rounded-md border border-border/60 bg-card/40 p-3 sm:grid-cols-[1fr_140px_1fr_auto]">
      <div className="space-y-1">
        <Label className="text-xs">Método</Label>
        <Select value={methodId} onChange={(e) => setMethodId(e.target.value)}>
          {paymentMethods.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
              {m.requiresReference ? " *" : ""}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Monto (S/)</Label>
        <Input
          type="text"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">
          Referencia{method?.requiresReference ? " *" : ""}
        </Label>
        <Input
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          placeholder={
            method?.requiresReference
              ? "N° de operación / voucher"
              : "Opcional"
          }
        />
      </div>
      <div className="flex items-end">
        <Button type="button" onClick={submit} disabled={isPending}>
          {isPending ? (
            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
          ) : (
            <Plus className="mr-1 h-4 w-4" />
          )}
          Cobrar
        </Button>
      </div>
    </div>
  );
}
