import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

const ADMIN_DOC_TYPE = process.env.SEED_ADMIN_DOCUMENT_TYPE ?? "DNI";
const ADMIN_DOC_NUMBER = process.env.SEED_ADMIN_DOCUMENT_NUMBER ?? "12345678";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "Admin.Muelitas.2026";

const uniqueDni = () =>
  String(Math.floor(20_000_000 + Math.random() * 79_999_999)).padStart(8, "0");

const suffix = () => Math.random().toString(36).slice(2, 8).toUpperCase();

describe("Clinical (medical history + allergies) (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let dentistToken: string;
  let receptionToken: string;
  let adminUserId: string;
  let patientId: string;
  const createdUserIds: string[] = [];
  const createdPatientIds: string[] = [];

  const createUserByAdmin = async (roleCode: string) => {
    const docNumber = uniqueDni();
    const created = await request(app.getHttpServer())
      .post("/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        firstName: `TEST_${roleCode}`,
        lastNamePaternal: "USER",
        roleCode,
      });
    expect(created.status).toBe(201);
    createdUserIds.push(created.body.id);
    const login = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ documentTypeCode: "DNI", documentNumber: docNumber, password: docNumber });
    await request(app.getHttpServer())
      .post("/auth/change-password")
      .set("Authorization", `Bearer ${login.body.accessToken}`)
      .send({ currentPassword: docNumber, newPassword: `${docNumber}Nueva.1` });
    const login2 = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        password: `${docNumber}Nueva.1`,
      });
    return login2.body.accessToken as string;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);

    const login = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        documentTypeCode: ADMIN_DOC_TYPE,
        documentNumber: ADMIN_DOC_NUMBER,
        password: ADMIN_PASSWORD,
      });
    adminToken = login.body.accessToken;
    const me = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Authorization", `Bearer ${adminToken}`);
    adminUserId = me.body.id;

    dentistToken = await createUserByAdmin("DENTISTA");
    receptionToken = await createUserByAdmin("RECEPCION");

    const patientRes = await request(app.getHttpServer())
      .post("/patients")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: uniqueDni(),
        firstName: `PT_${suffix()}`,
        lastNamePaternal: "CLINICAL",
      });
    expect(patientRes.status).toBe(201);
    patientId = patientRes.body.id;
    createdPatientIds.push(patientId);
  });

  afterAll(async () => {
    if (createdPatientIds.length > 0) {
      await prisma.allergy.deleteMany({ where: { patientId: { in: createdPatientIds } } });
      await prisma.medicalHistory.deleteMany({
        where: { patientId: { in: createdPatientIds } },
      });
      await prisma.patient.deleteMany({ where: { id: { in: createdPatientIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.session.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.session.deleteMany({ where: { userId: adminUserId } });
    await app.close();
  });

  it("GET /patients/:id/medical-history requires auth (401)", async () => {
    const res = await request(app.getHttpServer()).get(
      `/patients/${patientId}/medical-history`
    );
    expect(res.status).toBe(401);
  });

  it("POST medical-history as DENTISTA creates; RECEPCION 403", async () => {
    const badRole = await request(app.getHttpServer())
      .post(`/patients/${patientId}/medical-history`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ type: "OBSERVACION", title: "no", description: "no" });
    expect(badRole.status).toBe(403);

    const created = await request(app.getHttpServer())
      .post(`/patients/${patientId}/medical-history`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({
        type: "CONDICION_CRONICA",
        title: "Diabetes tipo 2",
        description: "Diagnóstico 2020; controlada con metformina 850mg",
      });
    expect(created.status).toBe(201);
    expect(created.body.type).toBe("CONDICION_CRONICA");
    expect(created.body.voided).toBe(false);
  });

  it("PATCH void: DENTISTA cannot; ADMIN can with reason; second void 400", async () => {
    const created = await request(app.getHttpServer())
      .post(`/patients/${patientId}/medical-history`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({
        type: "OBSERVACION",
        title: "Nota incorrecta",
        description: "Nota que resultó ser errónea",
      });
    expect(created.status).toBe(201);
    const id = created.body.id;

    const dentistVoid = await request(app.getHttpServer())
      .patch(`/medical-history/${id}/void`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ voidReason: "cambio" });
    expect(dentistVoid.status).toBe(403);

    const adminVoid = await request(app.getHttpServer())
      .patch(`/medical-history/${id}/void`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ voidReason: "Datos erróneos, se registró en el paciente equivocado" });
    expect(adminVoid.status).toBe(200);
    expect(adminVoid.body.voided).toBe(true);
    expect(adminVoid.body.voidReason).toContain("erróneos");

    const twice = await request(app.getHttpServer())
      .patch(`/medical-history/${id}/void`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ voidReason: "again" });
    expect(twice.status).toBe(400);
  });

  it("GET medical-history returns entries with voided flag propagated", async () => {
    const res = await request(app.getHttpServer())
      .get(`/patients/${patientId}/medical-history`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(2);
    const voided = res.body.find((e: { voided: boolean }) => e.voided);
    expect(voided).toBeDefined();
    expect(voided.voidedBy).not.toBeNull();
  });

  it("POST allergies: DENTISTA creates; RECEPCION 403", async () => {
    const badRole = await request(app.getHttpServer())
      .post(`/patients/${patientId}/allergies`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ substance: "Penicilina", severity: "SEVERA" });
    expect(badRole.status).toBe(403);

    const created = await request(app.getHttpServer())
      .post(`/patients/${patientId}/allergies`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({
        substance: "penicilina",
        severity: "SEVERA",
        reaction: "Anafilaxia",
      });
    expect(created.status).toBe(201);
    expect(created.body.substance).toBe("PENICILINA");
    expect(created.body.severity).toBe("SEVERA");
  });

  it("PATCH allergies: DENTISTA can update; ADMIN can deactivate", async () => {
    const list = await request(app.getHttpServer())
      .get(`/patients/${patientId}/allergies`)
      .set("Authorization", `Bearer ${dentistToken}`);
    const id = list.body[0].id;

    const updated = await request(app.getHttpServer())
      .patch(`/allergies/${id}`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ severity: "MODERADA", notes: "Reacción leve con antihistamínicos" });
    expect(updated.status).toBe(200);
    expect(updated.body.severity).toBe("MODERADA");
    expect(updated.body.notes).toContain("antihistamínicos");

    const deactivated = await request(app.getHttpServer())
      .patch(`/allergies/${id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ active: false });
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.active).toBe(false);
  });

  it("GET /patients/:id/medical-history for other-clinic patient returns 404", async () => {
    const otherClinic = await prisma.clinic.create({
      data: { name: `Otra Clinica ${suffix()}` },
    });
    const dt = await prisma.documentType.findUniqueOrThrow({ where: { code: "DNI" } });
    const outsider = await prisma.patient.create({
      data: {
        clinicId: otherClinic.id,
        documentTypeId: dt.id,
        documentNumber: uniqueDni(),
        firstName: "OUTSIDER",
        lastNamePaternal: "PATIENT",
      },
    });

    const res = await request(app.getHttpServer())
      .get(`/patients/${outsider.id}/medical-history`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(404);

    await prisma.patient.delete({ where: { id: outsider.id } });
    await prisma.clinic.delete({ where: { id: otherClinic.id } });
  });
});
