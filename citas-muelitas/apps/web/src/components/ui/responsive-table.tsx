import { cn } from "@/lib/utils";

/**
 * Contenedor de scroll horizontal para tablas densas. En móvil deja hacer
 * swipe lateral en lugar de romper el layout.
 */
export function ResponsiveTable({
  children,
  minWidth = 720,
  className,
}: {
  children: React.ReactNode;
  minWidth?: number;
  className?: string;
}) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <div style={{ minWidth }}>{children}</div>
    </div>
  );
}
