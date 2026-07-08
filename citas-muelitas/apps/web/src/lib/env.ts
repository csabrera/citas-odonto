export const env = {
  API_URL_INTERNAL:
    process.env.API_URL_INTERNAL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001",
} as const;
