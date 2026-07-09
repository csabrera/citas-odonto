import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type {
  AllergyDto,
  MedicalHistoryEntryDto,
  MeResponse,
  PatientDetailDto,
} from "@muelitas/shared-types";
import { ApiError } from "@/lib/api";
import { apiWithSession } from "@/lib/server-api";
import { PatientTabs } from "./patient-tabs";

export const dynamic = "force-dynamic";

async function fetchData(id: string) {
  try {
    const [patient, history, allergies, me] = await Promise.all([
      apiWithSession<PatientDetailDto>(`/patients/${id}`),
      apiWithSession<MedicalHistoryEntryDto[]>(`/patients/${id}/medical-history`),
      apiWithSession<AllergyDto[]>(`/patients/${id}/allergies`),
      apiWithSession<MeResponse>("/auth/me"),
    ]);
    return { patient, history, allergies, me };
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
}

export default async function PatientDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const { patient, history, allergies, me } = await fetchData(params.id);
  const canWriteClinical = me.role.code === "ADMIN" || me.role.code === "DENTISTA";
  const canVoid = me.role.code === "ADMIN";

  return (
    <div className="space-y-6">
      <Link
        href="/pacientes"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver al listado
      </Link>

      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {patient.firstName} {patient.lastNamePaternal}
            {patient.lastNameMaternal ? ` ${patient.lastNameMaternal}` : ""}
          </h1>
          <p className="text-sm text-muted-foreground">
            {patient.documentType.code} · {patient.documentNumber}
            {patient.branch ? ` · ${patient.branch.name}` : ""}
          </p>
        </div>
        {patient.active ? (
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
            Activo
          </span>
        ) : (
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
            Inactivo
          </span>
        )}
      </div>

      <PatientTabs
        patient={patient}
        history={history}
        allergies={allergies}
        canWriteClinical={canWriteClinical}
        canVoid={canVoid}
      />
    </div>
  );
}
