import { api } from "./api";
import { readAccessToken } from "./session";

export function apiWithSession<T>(
  path: string,
  opts: Omit<Parameters<typeof api>[1], "accessToken"> = {}
): Promise<T> {
  const token = readAccessToken();
  return api<T>(path, { ...opts, accessToken: token });
}
