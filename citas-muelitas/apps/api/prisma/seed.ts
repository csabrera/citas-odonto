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
  const specialties = [
    { code: "GENERAL", name: "Odontología General" },
    { code: "ORTO", name: "Ortodoncia" },
    { code: "ENDO", name: "Endodoncia" },
    { code: "PERIO", name: "Periodoncia" },
    { code: "CIRU_MAXI", name: "Cirugía Bucal y Maxilofacial" },
    { code: "ODONTOPED", name: "Odontopediatría" },
    { code: "REHAB", name: "Rehabilitación Oral" },
    { code: "ESTE", name: "Estética Dental" },
    { code: "IMPLANTO", name: "Implantología" },
  ];
  for (const s of specialties) {
    await prisma.specialty.upsert({
      where: { code: s.code },
      update: { name: s.name },
      create: s,
    });
  }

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
    update: { name: "Sede Principal" },
    create: {
      id: "seed-branch-principal",
      clinicId: clinic.id,
      name: "Sede Principal",
      address: "Av. Demo 123, Lima",
      phone: "017001234",
    },
  });

  await prisma.branch.upsert({
    where: { id: "seed-branch-norte" },
    update: { name: "Sede Norte" },
    create: {
      id: "seed-branch-norte",
      clinicId: clinic.id,
      name: "Sede Norte",
      address: "Av. Túpac Amaru 456, Comas",
      phone: "017005678",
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

  const serviceCategories = [
    { code: "DIAG", name: "Diagnóstico" },
    { code: "PREV", name: "Preventiva" },
    { code: "REST", name: "Restauradora" },
    { code: "ENDO", name: "Endodoncia" },
    { code: "PERIO", name: "Periodoncia" },
    { code: "CIRU", name: "Cirugía" },
    { code: "ESTE", name: "Estética" },
    { code: "ORTO", name: "Ortodoncia" },
  ];
  const categoriesByCode = new Map<string, string>();
  for (const c of serviceCategories) {
    const category = await prisma.serviceCategory.upsert({
      where: {
        service_category_code_unique: { clinicId: clinic.id, code: c.code },
      },
      update: { name: c.name },
      create: { clinicId: clinic.id, code: c.code, name: c.name },
    });
    categoriesByCode.set(c.code, category.id);
  }

  const services = [
    {
      code: "EVAL_INICIAL",
      categoryCode: "DIAG",
      name: "Evaluación inicial",
      estimatedDurationMinutes: 30,
      basePrice: "50.00",
    },
    {
      code: "LIMPIEZA_DENTAL",
      categoryCode: "PREV",
      name: "Limpieza dental",
      estimatedDurationMinutes: 60,
      basePrice: "120.00",
    },
    {
      code: "FLUORIZACION",
      categoryCode: "PREV",
      name: "Fluorización",
      estimatedDurationMinutes: 20,
      basePrice: "40.00",
    },
    {
      code: "RESINA_SIMPLE",
      categoryCode: "REST",
      name: "Resina simple",
      estimatedDurationMinutes: 60,
      basePrice: "150.00",
    },
    {
      code: "ENDO_UNIRRAD",
      categoryCode: "ENDO",
      name: "Endodoncia unirradicular",
      estimatedDurationMinutes: 90,
      basePrice: "450.00",
    },
    {
      code: "EXTRACCION_SIMPLE",
      categoryCode: "CIRU",
      name: "Extracción simple",
      estimatedDurationMinutes: 45,
      basePrice: "180.00",
    },
  ];
  for (const s of services) {
    const categoryId = categoriesByCode.get(s.categoryCode);
    if (!categoryId) continue;
    await prisma.service.upsert({
      where: { service_code_unique: { clinicId: clinic.id, code: s.code } },
      update: {
        categoryId,
        name: s.name,
        estimatedDurationMinutes: s.estimatedDurationMinutes,
        basePrice: s.basePrice,
      },
      create: {
        clinicId: clinic.id,
        categoryId,
        code: s.code,
        name: s.name,
        estimatedDurationMinutes: s.estimatedDurationMinutes,
        basePrice: s.basePrice,
      },
    });
  }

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
