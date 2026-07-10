import { hexToHslTriplet, isValidHex } from "@muelitas/shared-types";

/**
 * Inyecta CSS variables custom (--primary y --brand) sobrescritas por la
 * configuración de la clínica. Se pinta en el <body> del layout dashboard.
 * Trabaja en light y dark: la única fuente son los hex del admin.
 */
export function ThemeInjector({
  primaryHex,
  brandHex,
}: {
  primaryHex: string;
  brandHex: string;
}) {
  const parts: string[] = [];
  if (isValidHex(primaryHex)) {
    const triplet = hexToHslTriplet(primaryHex);
    parts.push(`--primary: ${triplet};`);
    parts.push(`--ring: ${triplet};`);
  }
  if (isValidHex(brandHex)) {
    parts.push(`--brand: ${hexToHslTriplet(brandHex)};`);
  }
  const css = `:root, .dark { ${parts.join(" ")} }`;
  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}
