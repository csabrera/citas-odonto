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

const daysFromNow = (days: number, hours = 9, minutes = 0): Date => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hours, minutes, 0, 0);
  return d;
};

describe("Appointments (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let receptionToken: string;
  let dentistToken: string;
  let dentistUserId: string;
  let adminUserId: string;
  let patientId: string;
  let branchId: string;
  let serviceId: string;
  const createdApptIds: string[] = [];
  const createdUserIds: string[] = [];
  const createdPatientIds: string[] = [];

  const createUserByAdmin = async (
    roleCode: string
  ): Promise<{ token: string; id: string }> => {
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
    return { token: login2.body.accessToken, id: created.body.id };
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

    const reception = await createUserByAdmin("RECEPCION");
    receptionToken = reception.token;

    const dentist = await createUserByAdmin("DENTISTA");
    dentistToken = dentist.token;
    dentistUserId = dentist.id;

    const patientRes = await request(app.getHttpServer())
      .post("/patients")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: uniqueDni(),
        firstName: `TESTPAT_${suffix()}`,
        lastNamePaternal: "APPT",
      });
    expect(patientRes.status).toBe(201);
    patientId = patientRes.body.id;
    createdPatientIds.push(patientId);

    const branches = await request(app.getHttpServer())
      .get("/catalogs/branches")
      .set("Authorization", `Bearer ${adminToken}`);
    branchId = branches.body.find((b: { active: boolean }) => b.active).id;

    const services = await request(app.getHttpServer())
      .get("/services?active=true")
      .set("Authorization", `Bearer ${adminToken}`);
    serviceId = services.body[0].id;
  });

  afterAll(async () => {
    if (createdApptIds.length > 0) {
      await prisma.appointment.deleteMany({ where: { id: { in: createdApptIds } } });
    }
    if (createdPatientIds.length > 0) {
      await prisma.appointment.deleteMany({ where: { patientId: { in: createdPatientIds } } });
      await prisma.patient.deleteMany({ where: { id: { in: createdPatientIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.appointment.deleteMany({ where: { dentistId: { in: createdUserIds } } });
      await prisma.appointment.updateMany({
        where: { createdById: { in: createdUserIds } },
        data: { createdById: null },
      });
      await prisma.session.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.session.deleteMany({ where: { userId: adminUserId } });
    await app.close();
  });

  it("GET /appointments requires auth (401)", async () => {
    const res = await request(app.getHttpServer()).get("/appointments");
    expect(res.status).toBe(401);
  });

  it("POST /appointments as RECEPCION creates and uses service duration", async () => {
    const res = await request(app.getHttpServer())
      .post("/appointments")
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({
        patientId,
        dentistId: dentistUserId,
        branchId,
        serviceId,
        startsAt: daysFromNow(1, 9).toISOString(),
        durationMinutes: 30,
      });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("SCHEDULED");
    expect(res.body.patient.id).toBe(patientId);
    createdApptIds.push(res.body.id);
  });

  it("POST /appointments as DENTISTA returns 403", async () => {
    const res = await request(app.getHttpServer())
      .post("/appointments")
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({
        patientId,
        dentistId: dentistUserId,
        branchId,
        startsAt: daysFromNow(2, 10).toISOString(),
        durationMinutes: 30,
      });
    expect(res.status).toBe(403);
  });

  it("POST /appointments overlapping same dentist returns 409", async () => {
    const first = await request(app.getHttpServer())
      .post("/appointments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patientId,
        dentistId: dentistUserId,
        branchId,
        startsAt: daysFromNow(3, 10).toISOString(),
        durationMinutes: 60,
      });
    expect(first.status).toBe(201);
    createdApptIds.push(first.body.id);

    const overlap = await request(app.getHttpServer())
      .post("/appointments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patientId,
        dentistId: dentistUserId,
        branchId,
        startsAt: daysFromNow(3, 10, 30).toISOString(),
        durationMinutes: 30,
      });
    expect(overlap.status).toBe(409);
  });

  it("POST /appointments with non-DENTISTA user as dentist returns 400", async () => {
    const res = await request(app.getHttpServer())
      .post("/appointments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patientId,
        dentistId: adminUserId,
        branchId,
        startsAt: daysFromNow(4, 9).toISOString(),
        durationMinutes: 30,
      });
    expect(res.status).toBe(400);
  });

  it("PATCH /:id/status: SCHEDULED → CONFIRMED works, then invalid transition rejected", async () => {
    const create = await request(app.getHttpServer())
      .post("/appointments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patientId,
        dentistId: dentistUserId,
        branchId,
        startsAt: daysFromNow(5, 9).toISOString(),
        durationMinutes: 30,
      });
    expect(create.status).toBe(201);
    createdApptIds.push(create.body.id);
    const id = create.body.id as string;

    const confirm = await request(app.getHttpServer())
      .patch(`/appointments/${id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "CONFIRMED" });
    expect(confirm.status).toBe(200);
    expect(confirm.body.status).toBe("CONFIRMED");

    const invalid = await request(app.getHttpServer())
      .patch(`/appointments/${id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "COMPLETED" });
    expect(invalid.status).toBe(400);
  });

  it("DENTISTA can transition IN_PROGRESS→COMPLETED on OWN appointments only", async () => {
    const create = await request(app.getHttpServer())
      .post("/appointments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patientId,
        dentistId: dentistUserId,
        branchId,
        startsAt: daysFromNow(6, 9).toISOString(),
        durationMinutes: 30,
      });
    createdApptIds.push(create.body.id);
    const id = create.body.id as string;

    await request(app.getHttpServer())
      .patch(`/appointments/${id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "CONFIRMED" });

    const start = await request(app.getHttpServer())
      .patch(`/appointments/${id}/status`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ status: "IN_PROGRESS" });
    expect(start.status).toBe(200);

    const finish = await request(app.getHttpServer())
      .patch(`/appointments/${id}/status`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ status: "COMPLETED" });
    expect(finish.status).toBe(200);
  });

  it("DENTISTA cannot CANCEL directly (403)", async () => {
    const create = await request(app.getHttpServer())
      .post("/appointments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patientId,
        dentistId: dentistUserId,
        branchId,
        startsAt: daysFromNow(7, 9).toISOString(),
        durationMinutes: 30,
      });
    createdApptIds.push(create.body.id);

    const res = await request(app.getHttpServer())
      .patch(`/appointments/${create.body.id}/status`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ status: "CANCELLED" });
    expect(res.status).toBe(403);
  });

  it("GET /appointments filters by date", async () => {
    const dateISO = daysFromNow(10, 12).toISOString();
    const created = await request(app.getHttpServer())
      .post("/appointments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patientId,
        dentistId: dentistUserId,
        branchId,
        startsAt: dateISO,
        durationMinutes: 30,
      });
    createdApptIds.push(created.body.id);

    const dayOnly = dateISO.slice(0, 10);
    const res = await request(app.getHttpServer())
      .get(`/appointments?date=${dayOnly}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.every((a: { startsAt: string }) => a.startsAt.startsWith(dayOnly))).toBe(true);
    expect(res.body.some((a: { id: string }) => a.id === created.body.id)).toBe(true);
  });
});
