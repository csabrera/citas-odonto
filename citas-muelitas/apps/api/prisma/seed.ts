import { PrismaClient } from "@prisma/client";
import * as argon2 from "argon2";

const prisma = new PrismaClient();

async function main() {
  const documentTypes = [
    { code: "DNI", name: "Documento Nacional de Identidad" },
    { code: "CE", name: "Carnet de Extranjería" },
    { code: "PASAPORTE", name: "Pasaporte" },
    { code: "RUC", name: "Registro Único de Contribuyente" },
  ];
  for (const dt of documentTypes) {
    await prisma.documentType.upsert({
      where: { code: dt.code },
      update: {},
      create: dt,
    });
  }

  const roles = [
    { code: "ADMIN", name: "Administrador", description: "Acceso total al sistema" },
    { code: "DENTISTA", name: "Dentista", description: "Personal clínico odontológico" },
    {
      code: "RECEPCION",
      name: "Recepción",
      description: "Agenda de citas y check-in de atenciones",
    },
    {
      code: "ASISTENTE",
      name: "Asistente",
      description: "Triaje y preparación del flujo de atención",
    },
  ];
  for (const r of roles) {
    await prisma.role.upsert({
      where: { code: r.code },
      update: { name: r.name, description: r.description },
      create: r,
    });
  }

  const clinic = await prisma.clinic.upsert({
    where: { id: "seed-clinic-demo" },
    update: {},
    create: { id: "seed-clinic-demo", name: "Clínica Demo Muelitas" },
  });

  const branch = await prisma.branch.upsert({
    where: { id: "seed-branch-principal" },
    update: {},
    create: {
      id: "seed-branch-principal",
      clinicId: clinic.id,
      name: "Sede Principal",
      address: "Av. Demo 123, Lima",
    },
  });

  const adminDocType = await prisma.documentType.findUniqueOrThrow({
    where: { code: process.env.SEED_ADMIN_DOCUMENT_TYPE ?? "DNI" },
  });
  const adminRole = await prisma.role.findUniqueOrThrow({ where: { code: "ADMIN" } });

  const passwordHash = await argon2.hash(
    process.env.SEED_ADMIN_PASSWORD ?? "Admin.Muelitas.2026",
    { type: argon2.argon2id }
  );

  await prisma.user.upsert({
    where: {
      user_document_unique: {
        clinicId: clinic.id,
        documentTypeId: adminDocType.id,
        documentNumber: process.env.SEED_ADMIN_DOCUMENT_NUMBER ?? "12345678",
      },
    },
    update: {},
    create: {
      clinicId: clinic.id,
      branchId: branch.id,
      documentTypeId: adminDocType.id,
      documentNumber: process.env.SEED_ADMIN_DOCUMENT_NUMBER ?? "12345678",
      passwordHash,
      roleId: adminRole.id,
      firstName: process.env.SEED_ADMIN_FIRST_NAME ?? "Admin",
      lastNamePaternal: process.env.SEED_ADMIN_LAST_NAME_PATERNAL ?? "Demo",
      lastNameMaternal: process.env.SEED_ADMIN_LAST_NAME_MATERNAL ?? null,
      email: "admin@muelitas.local",
      mustChangePassword: false,
    },
  });

  console.log("Seed completado.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
