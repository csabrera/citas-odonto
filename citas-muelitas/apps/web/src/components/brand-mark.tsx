import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Wordmark del producto. El punto en oro (color --brand) es la firma
 * visual. El texto viene del ClinicSettings (displayName).
 */
export function BrandMark({
  className,
  size = "md",
  href = "/panel",
  name,
}: {
  className?: string;
  size?: "sm" | "md" | "lg";
  href?: string | null;
  name: string;
}) {
  const sizeCls =
    size === "lg" ? "text-4xl" : size === "sm" ? "text-lg" : "text-2xl";
  const content = (
    <span className={cn("display leading-none", sizeCls, className)}>
      {name}
      <span className="text-brand">.</span>
    </span>
  );
  if (href === null) return content;
  return (
    <Link href={href} aria-label={`${name} — inicio`} className="inline-block">
      {content}
    </Link>
  );
}
