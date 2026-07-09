"use client";

import { Activity, ClipboardList, User } from "lucide-react";
import type {
  AllergyDto,
  MedicalHistoryEntryDto,
  PatientDetailDto,
} from "@muelitas/shared-types";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HistoryPanel } from "./history-panel";
import { AllergiesPanel } from "./allergies-panel";

interface Props {
  patient: PatientDetailDto;
  history: MedicalHistoryEntryDto[];
  allergies: AllergyDto[];
  canWriteClinical: boolean;
  canVoid: boolean;
}

export function PatientTabs({
  patient,
  history,
  allergies,
  canWriteClinical,
  canVoid,
}: Props) {
  const activeHistoryCount = history.filter((h) => !h.voided).length;
  const activeAllergyCount = allergies.filter((a) => a.active).length;

  return (
    <Tabs defaultValue="perfil">
      <TabsList>
        <TabsTrigger value="perfil">
          <User className="h-3.5 w-3.5" />
          Perfil
        </TabsTrigger>
        <TabsTrigger value="historia">
          <ClipboardList className="h-3.5 w-3.5" />
          Historia clínica
          {activeHistoryCount > 0 && (
            <span className="ml-1 rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-semibold">
              {activeHistoryCount}
            </span>
          )}
        </TabsTrigger>
        <TabsTrigger value="alergias">
          <Activity className="h-3.5 w-3.5" />
          Alergias
          {activeAllergyCount > 0 && (
            <span className="ml-1 rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-semibold">
              {activeAllergyCount}
            </span>
          )}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="perfil">
        <ProfileCard patient={patient} />
      </TabsContent>

      <TabsContent value="historia">
        <HistoryPanel
          patientId={patient.id}
          entries={history}
          canWrite={canWriteClinical}
          canVoid={canVoid}
        />
      </TabsContent>

      <TabsContent value="alergias">
        <AllergiesPanel
          patientId={patient.id}
          allergies={allergies}
          canWrite={canWriteClinical}
        />
      </TabsContent>
    </Tabs>
  );
}

function ProfileCard({ patient }: { patient: PatientDetailDto }) {
  const birthDate = patient.birthDate ? new Date(patient.birthDate) : null;
  const age = birthDate ? computeAge(birthDate) : null;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardContent className="p-5 space-y-2 text-sm">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Datos personales
          </h3>
          <Row label="Documento">
            {patient.documentType.code} · {patient.documentNumber}
          </Row>
          <Row label="Nombre completo">
            {patient.firstName} {patient.lastNamePaternal}
            {patient.lastNameMaternal ? ` ${patient.lastNameMaternal}` : ""}
          </Row>
          <Row label="Género">
            {patient.gender === "F"
              ? "Femenino"
              : patient.gender === "M"
              ? "Masculino"
              : patient.gender === "O"
              ? "Otro"
              : "—"}
          </Row>
          <Row label="Fecha de nacimiento">
            {birthDate
              ? birthDate.toLocaleDateString("es-PE", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                }) + (age !== null ? ` · ${age} años` : "")
              : "—"}
          </Row>
          <Row label="Sede de registro">{patient.branch?.name ?? "—"}</Row>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5 space-y-2 text-sm">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Contacto
          </h3>
          <Row label="Celular / WhatsApp">{patient.phone ?? "—"}</Row>
          <Row label="Email">{patient.email ?? "—"}</Row>
          <Row label="Dirección">{patient.address ?? "—"}</Row>
          <Row label="Contacto emergencia">{patient.emergencyContactName ?? "—"}</Row>
          <Row label="Celular emergencia">{patient.emergencyContactPhone ?? "—"}</Row>
        </CardContent>
      </Card>

      {patient.notes && (
        <Card className="md:col-span-2">
          <CardContent className="p-5">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Notas
            </h3>
            <p className="whitespace-pre-wrap text-sm">{patient.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border/40 py-1.5 last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground/90 text-right">{children}</span>
    </div>
  );
}

function computeAge(birthDate: Date): number {
  const now = new Date();
  const years = now.getFullYear() - birthDate.getFullYear();
  const monthDiff = now.getMonth() - birthDate.getMonth();
  const dayDiff = now.getDate() - birthDate.getDate();
  if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) return years - 1;
  return years;
}
