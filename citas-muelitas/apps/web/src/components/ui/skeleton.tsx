import { cn } from "@/lib/utils";

/**
 * Bloque animado (shimmer) para estados de carga.
 * Usa el mismo bg-muted del tema para integrarse con la paleta.
 */
export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-muted",
        className
      )}
      {...props}
    />
  );
}
