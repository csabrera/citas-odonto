import { cn } from "@/lib/utils";

/**
 * Firma numérica del producto.
 *
 * Todas las cifras "operativas" — dinero, horas, DNIs, correlativos —
 * se renderizan con estos componentes para que compartan el rasgo
 * grabado en mono. Cualquier `tabular-nums` suelto en la app debería
 * migrarse a estos cuando represente una cifra reconocible.
 */

interface MoneyProps {
  value: string | number;
  currency?: string;
  className?: string;
  strong?: boolean;
}

/** Montos en soles. Ej: <Money value="1240.00" /> → "S/ 1,240.00" */
export function Money({ value, currency = "S/", className, strong }: MoneyProps) {
  const num = typeof value === "string" ? Number(value) : value;
  const formatted = Number.isFinite(num)
    ? num.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : String(value);
  return (
    <span className={cn("num inline-flex items-baseline gap-1", strong && "font-medium", className)}>
      <span className="text-[0.85em] text-muted-foreground">{currency}</span>
      <span>{formatted}</span>
    </span>
  );
}

interface TimeStampProps {
  value: string | Date;
  className?: string;
  withDate?: boolean;
}

/** Horas HH:MM (opcional con fecha corta). Ej: <TimeStamp value={apptStartsAt} /> */
export function TimeStamp({ value, className, withDate }: TimeStampProps) {
  const d = typeof value === "string" ? new Date(value) : value;
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const dateShort = d.toLocaleDateString("es-PE", { day: "2-digit", month: "short" });
  return (
    <span className={cn("num", className)}>
      {withDate && <span className="text-muted-foreground">{dateShort} · </span>}
      {hh}:{mm}
    </span>
  );
}

interface DniCodeProps {
  value: string;
  type?: string;
  className?: string;
}

/** Documento de identidad. Ej: <DniCode value="74538291" type="DNI" /> */
export function DniCode({ value, type, className }: DniCodeProps) {
  return (
    <span className={cn("num text-muted-foreground", className)}>
      {type && <span className="mr-1 text-[0.85em]">{type}</span>}
      {value}
    </span>
  );
}

interface InvoiceRefProps {
  series: string;
  number: number;
  className?: string;
}

/** Correlativo de comprobante. Ej: <InvoiceRef series="R001" number={42} /> → "R001-000042" */
export function InvoiceRef({ series, number, className }: InvoiceRefProps) {
  return (
    <span className={cn("num tracking-wider", className)}>
      {series}-{String(number).padStart(6, "0")}
    </span>
  );
}

interface DurationProps {
  minutes: number;
  className?: string;
}

/** Duración en minutos. Ej: <Duration minutes={60} /> → "60 min" */
export function Duration({ minutes, className }: DurationProps) {
  return (
    <span className={cn("num", className)}>
      {minutes}
      <span className="ml-1 text-[0.85em] text-muted-foreground">min</span>
    </span>
  );
}
