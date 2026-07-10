import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type {
  EncounterDetailDto,
  MeResponse,
  ServiceSummaryDto,
} from "@muelitas/shared-types";
import { ENCOUNTER_STATUS_LABELS } from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";
import { EncounterDetailView } from "./encounter-detail";

export const dynamic = "force-dynamic";

async function fetchData(id: string) {
  try {
    const [encounter, services, me] = await Promise.all([
      apiWithSession<EncounterDetailDto>(`/encounters/${id}`),
      apiWithSession<ServiceSummaryDto[]>("/services?active=true"),
      apiWithSession<MeResponse>("/auth/me"),
    ]);
    return { encounter, services, me };
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
}

export default async function EncounterDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const { encounter, services, me } = await fetchData(params.id);

  return (
    <div className="space-y-6">
      <Link
        href="/atenciones"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver a atenciones
      </Link>

      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Atención — {ENCOUNTER_STATUS_LABELS[encounter.status]}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            <Link
              href={`/pacientes/${encounter.patient.id}`}
              className="hover:text-primary hover:underline"
            >
              {encounter.patient.firstName} {encounter.patient.lastNamePaternal}
              {encounter.patient.lastNameMaternal
                ? ` ${encounter.patient.lastNameMaternal}`
                : ""}
            </Link>
          </h1>
          <p className="text-sm text-muted-foreground">
            DNI {encounter.patient.documentNumber} · Dentista {encounter.dentist.firstName}{" "}
            {encounter.dentist.lastNamePaternal} · Sede {encounter.branch.name}
          </p>
          <p className="text-xs text-muted-foreground">
            Check-in:{" "}
            {new Date(encounter.checkedInAt).toLocaleString("es-PE", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        </div>
      </div>

      <EncounterDetailView encounter={encounter} services={services} me={me} />
    </div>
  );
}
