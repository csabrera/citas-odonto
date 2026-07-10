import { redirect } from "next/navigation";
import type { ClinicSettingsDto, MeResponse } from "@muelitas/shared-types";
import {
  DEFAULT_BRAND_HEX,
  DEFAULT_DISPLAY_NAME,
  DEFAULT_PRIMARY_HEX,
} from "@muelitas/shared-types";
import { api, ApiError } from "@/lib/api";
import { readAccessToken, clearSessionCookies } from "@/lib/session";
import { apiWithSession } from "@/lib/server-api";
import { navFor } from "@/lib/nav";
import { Sidebar } from "@/components/sidebar";
import { MobileTopbar } from "@/components/mobile-topbar";
import { TopBar } from "@/components/topbar";
import { ThemeInjector } from "@/components/theme-injector";

async function fetchMe(): Promise<MeResponse> {
  const token = readAccessToken();
  if (!token) redirect("/login");
  try {
    return await api<MeResponse>("/auth/me", { accessToken: token });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      clearSessionCookies();
      redirect("/login");
    }
    throw err;
  }
}

async function fetchSettings(): Promise<ClinicSettingsDto | null> {
  try {
    return await apiWithSession<ClinicSettingsDto>("/clinic-settings");
  } catch {
    return null;
  }
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const me = await fetchMe();
  if (me.mustChangePassword) redirect("/cambiar-password");
  const settings = await fetchSettings();
  const links = navFor(me.role.code);
  const user = {
    firstName: me.firstName,
    lastNamePaternal: me.lastNamePaternal,
    roleCode: me.role.code,
    roleName: me.role.name,
  };
  const branchName = me.branch ? me.branch.name : null;

  const brandName = settings?.displayName ?? DEFAULT_DISPLAY_NAME;
  const primaryHex = settings?.primaryColor ?? DEFAULT_PRIMARY_HEX;
  const brandHex = settings?.brandColor ?? DEFAULT_BRAND_HEX;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <ThemeInjector primaryHex={primaryHex} brandHex={brandHex} />
      <Sidebar links={links} brandName={brandName} />
      <MobileTopbar
        links={links}
        user={user}
        branchName={branchName}
        brandName={brandName}
      />

      <div className="lg:pl-[260px]">
        <div className="hidden lg:block">
          <TopBar clinic={me.clinic.name} branch={branchName} user={user} />
        </div>
        <main className="w-full px-6 py-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
