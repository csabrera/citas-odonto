"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LogIn } from "lucide-react";
import type { AppointmentSummaryDto } from "@muelitas/shared-types";
import { Button } from "@/components/ui/button";
import { createEncounterAction } from "../atenciones/actions";

export function CheckInButton({
  appointment,
  currentRoleCode,
  size = "sm",
  variant = "secondary",
}: {
  appointment: AppointmentSummaryDto;
  currentRoleCode: string;
  size?: "sm" | "default";
  variant?: "secondary" | "default" | "ghost";
}) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const canCheckIn =
    ["ADMIN", "RECEPCION", "ASISTENTE"].includes(currentRoleCode) &&
    (appointment.status === "SCHEDULED" || appointment.status === "CONFIRMED");
  if (!canCheckIn) return null;

  const handle = () => {
    startTransition(async () => {
      const result = await createEncounterAction({
        patientId: appointment.patient.id,
        dentistId: appointment.dentist.id,
        branchId: appointment.branch.id,
        appointmentId: appointment.id,
      });
      if (result.ok && result.encounterId) {
        toast.success("Check-in registrado");
        router.push(`/atenciones/${result.encounterId}`);
      } else {
        toast.error(result.message ?? "Error.");
      }
    });
  };

  return (
    <Button type="button" size={size} variant={variant} onClick={handle} disabled={isPending}>
      <LogIn className="mr-1 h-3.5 w-3.5" />
      Check-in
    </Button>
  );
}
