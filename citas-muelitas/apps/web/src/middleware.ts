import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const ACCESS_COOKIE = "muelitas_access";
const PROTECTED_PREFIXES = ["/panel", "/pacientes", "/citas", "/servicios", "/reportes", "/configuracion"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const needsAuth = PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (!needsAuth) return NextResponse.next();

  const hasAccess = req.cookies.get(ACCESS_COOKIE)?.value;
  if (hasAccess) return NextResponse.next();

  const loginUrl = req.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.searchParams.set("from", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/panel/:path*",
    "/pacientes/:path*",
    "/citas/:path*",
    "/servicios/:path*",
    "/reportes/:path*",
    "/configuracion/:path*",
  ],
};
