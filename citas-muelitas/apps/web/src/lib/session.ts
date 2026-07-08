import { cookies } from "next/headers";

const ACCESS = "muelitas_access";
const REFRESH = "muelitas_refresh";

const isProd = process.env.NODE_ENV === "production";

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

export function setSessionCookies(tokens: SessionTokens): void {
  const store = cookies();
  store.set(ACCESS, tokens.accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 60 * 15,
  });
  store.set(REFRESH, tokens.refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function readAccessToken(): string | undefined {
  return cookies().get(ACCESS)?.value;
}

export function readRefreshToken(): string | undefined {
  return cookies().get(REFRESH)?.value;
}

export function clearSessionCookies(): void {
  const store = cookies();
  store.delete(ACCESS);
  store.delete(REFRESH);
}
