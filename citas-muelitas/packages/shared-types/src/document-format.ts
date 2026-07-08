export type DocumentInputMode = "numeric" | "text";

export interface DocumentFormat {
  code: string;
  label: string;
  pattern: RegExp;
  patternSource: string;
  inputMode: DocumentInputMode;
  minLength: number;
  maxLength: number;
  example: string;
  errorMessage: string;
}

const build = (
  spec: Omit<DocumentFormat, "patternSource"> & { pattern: RegExp }
): DocumentFormat => ({
  ...spec,
  patternSource: spec.pattern.source,
});

export const DOCUMENT_FORMATS: Record<string, DocumentFormat> = {
  DNI: build({
    code: "DNI",
    label: "Documento Nacional de Identidad",
    pattern: /^\d{8}$/,
    inputMode: "numeric",
    minLength: 8,
    maxLength: 8,
    example: "12345678",
    errorMessage: "El DNI debe tener exactamente 8 dígitos numéricos",
  }),
  RUC: build({
    code: "RUC",
    label: "Registro Único de Contribuyente",
    pattern: /^\d{11}$/,
    inputMode: "numeric",
    minLength: 11,
    maxLength: 11,
    example: "20123456789",
    errorMessage: "El RUC debe tener exactamente 11 dígitos numéricos",
  }),
  CE: build({
    code: "CE",
    label: "Carnet de Extranjería",
    pattern: /^[A-Z0-9]{9,20}$/,
    inputMode: "text",
    minLength: 9,
    maxLength: 20,
    example: "001234567",
    errorMessage: "El CE debe tener entre 9 y 20 caracteres alfanuméricos",
  }),
  PASAPORTE: build({
    code: "PASAPORTE",
    label: "Pasaporte",
    pattern: /^[A-Z0-9]{6,20}$/,
    inputMode: "text",
    minLength: 6,
    maxLength: 20,
    example: "AB1234567",
    errorMessage: "El pasaporte debe tener entre 6 y 20 caracteres alfanuméricos",
  }),
  PTP: build({
    code: "PTP",
    label: "Permiso Temporal de Permanencia",
    pattern: /^[A-Z0-9]{9,20}$/,
    inputMode: "text",
    minLength: 9,
    maxLength: 20,
    example: "PTP0000123",
    errorMessage: "El PTP debe tener entre 9 y 20 caracteres alfanuméricos",
  }),
  CPP: build({
    code: "CPP",
    label: "Carné de Permiso de Permanencia",
    pattern: /^[A-Z0-9]{9,20}$/,
    inputMode: "text",
    minLength: 9,
    maxLength: 20,
    example: "CPP0000123",
    errorMessage: "El CPP debe tener entre 9 y 20 caracteres alfanuméricos",
  }),
};

const FALLBACK: DocumentFormat = build({
  code: "OTHER",
  label: "Documento",
  pattern: /^[A-Z0-9-]{4,20}$/,
  inputMode: "text",
  minLength: 4,
  maxLength: 20,
  example: "",
  errorMessage: "El documento debe tener entre 4 y 20 caracteres alfanuméricos",
});

export function getDocumentFormat(code: string): DocumentFormat {
  return DOCUMENT_FORMATS[code.toUpperCase()] ?? FALLBACK;
}

export function normalizeDocumentNumber(code: string, raw: string): string {
  const format = getDocumentFormat(code);
  const upper = raw.trim().toUpperCase();
  return format.inputMode === "numeric" ? upper.replace(/\D/g, "") : upper.replace(/[^A-Z0-9]/g, "");
}

export interface DocumentValidationResult {
  ok: boolean;
  message?: string;
  normalized: string;
}

export function validateDocumentNumber(
  code: string,
  raw: string
): DocumentValidationResult {
  const format = getDocumentFormat(code);
  const normalized = normalizeDocumentNumber(code, raw);
  if (!format.pattern.test(normalized)) {
    return { ok: false, normalized, message: format.errorMessage };
  }
  return { ok: true, normalized };
}
