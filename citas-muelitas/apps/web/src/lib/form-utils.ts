import type {
  UseFormRegister,
  FieldValues,
  Path,
  UseFormRegisterReturn,
} from "react-hook-form";

type RHFChangeEvent = { target: HTMLInputElement; type?: unknown };

const forwardWith = (
  base: UseFormRegisterReturn,
  transform: (raw: string) => string
): UseFormRegisterReturn["onChange"] => {
  return (event: RHFChangeEvent) => {
    const raw = event.target.value;
    const next = transform(raw);
    if (next !== raw) event.target.value = next;
    return base.onChange(event);
  };
};

export function registerUppercase<T extends FieldValues>(
  register: UseFormRegister<T>,
  name: Path<T>
): UseFormRegisterReturn {
  const base = register(name);
  return {
    ...base,
    onChange: forwardWith(base, (v) => v.toUpperCase()),
  };
}

export function registerNumeric<T extends FieldValues>(
  register: UseFormRegister<T>,
  name: Path<T>,
  maxLength: number
): UseFormRegisterReturn {
  const base = register(name);
  return {
    ...base,
    onChange: forwardWith(base, (v) => v.replace(/\D/g, "").slice(0, maxLength)),
  };
}

export function registerAlphaNumeric<T extends FieldValues>(
  register: UseFormRegister<T>,
  name: Path<T>,
  maxLength: number
): UseFormRegisterReturn {
  const base = register(name);
  return {
    ...base,
    onChange: forwardWith(base, (v) =>
      v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, maxLength)
    ),
  };
}
