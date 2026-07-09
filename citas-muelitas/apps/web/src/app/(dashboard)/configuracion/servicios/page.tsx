import { redirect } from "next/navigation";
import type {
  MeResponse,
  ServiceCategoryDto,
  ServiceSummaryDto,
} from "@muelitas/shared-types";
import { apiWithSession } from "@/lib/server-api";
import { ServicesTabs } from "./tabs";

export const dynamic = "force-dynamic";

async function fetchData() {
  const me = await apiWithSession<MeResponse>("/auth/me");
  if (me.role.code !== "ADMIN") redirect("/panel");

  const [services, categories] = await Promise.all([
    apiWithSession<ServiceSummaryDto[]>("/services"),
    apiWithSession<ServiceCategoryDto[]>("/service-categories"),
  ]);
  return { me, services, categories };
}

export default async function ServicesPage() {
  const { me, services, categories } = await fetchData();
  const canWrite = me.role.code === "ADMIN";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Servicios</h1>
        <p className="text-sm text-muted-foreground">
          Catálogo de servicios y categorías de la clínica.
        </p>
      </div>
      <ServicesTabs services={services} categories={categories} canWrite={canWrite} />
    </div>
  );
}
