export interface ClinicSettingsDto {
  id: string;
  name: string;
  displayName: string;      // efectivo (displayName ?? name)
  primaryColor: string;     // efectivo (config ?? default #3C50E0)
  brandColor: string;       // efectivo (config ?? default #C58B34)
  isCustomized: {
    displayName: boolean;
    primaryColor: boolean;
    brandColor: boolean;
  };
}

export interface UpdateClinicSettingsRequest {
  displayName?: string | null;
  primaryColor?: string | null;
  brandColor?: string | null;
}

export const DEFAULT_PRIMARY_HEX = "#3C50E0";
export const DEFAULT_BRAND_HEX = "#C58B34";
export const DEFAULT_DISPLAY_NAME = "muelitas";

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHex(v: string): boolean {
  return HEX_RE.test(v);
}

/** Convierte #RRGGBB a "H S% L%" para CSS variables tipo hsl(var(--x)) */
export function hexToHslTriplet(hex: string): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.substring(0, 2), 16) / 255;
  const g = parseInt(clean.substring(2, 4), 16) / 255;
  const b = parseInt(clean.substring(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}
