import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Wordmark del producto. El punto en oro dental es la firma.
 * Nunca mezclar con emoji o iconos — el punto ya carga la identidad.
 */
export function BrandMark({
  className,
  size = "md",
  href = "/panel",
}: {
  className?: string;
  size?: "sm" | "md" | "lg";
  href?: string | null;
}) {
  const sizeCls =
    size === "lg"
      ? "text-4xl"
      : size === "sm"
        ? "text-lg"
        : "text-2xl";
  const content = (
    <span className={cn("display leading-none", sizeCls, className)}>
      muelitas<span className="text-brand">.</span>
    </span>
  );
  if (href === null) return content;
  return (
    <Link href={href} aria-label="muelitas — inicio" className="inline-block">
      {content}
    </Link>
  );
}
