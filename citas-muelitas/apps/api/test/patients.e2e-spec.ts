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

const uniquePhone = () =>
  "9" + String(Math.floor(Math.random() * 100_000_000)).padStart(8, "0");

describe("Patients (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let dentistToken: string;
  let receptionToken: string;
  let adminUserId: string;
  const createdUserIds: string[] = [];
  const createdPatientIds: string[] = [];
  let dniType: { id: string; code: string };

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
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        password: docNumber,
      });
    expect(login.status).toBe(200);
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
    expect(login2.status).toBe(200);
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
    const dt = await prisma.documentType.findUniqueOrThrow({ where: { code: "DNI" } });
    dniType = { id: dt.id, code: dt.code };

    dentistToken = await createUserByAdmin("DENTISTA");
    receptionToken = await createUserByAdmin("RECEPCION");
  });

  afterAll(async () => {
    if (createdPatientIds.length > 0) {
      await prisma.patient.deleteMany({ where: { id: { in: createdPatientIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.session.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.session.deleteMany({ where: { userId: adminUserId } });
    await app.close();
  });

  it("GET /patients requires auth (401)", async () => {
    const res = await request(app.getHttpServer()).get("/patients");
    expect(res.status).toBe(401);
  });

  it("POST /patients as ADMIN creates and normalizes names", async () => {
    const docNumber = uniqueDni();
    const res = await request(app.getHttpServer())
      .post("/patients")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        firstName: "juana",
        lastNamePaternal: "perez",
        lastNameMaternal: "gomez",
        birthDate: "1990-05-12",
        gender: "F",
        phone: uniquePhone(),
        email: "juana@example.com",
      });
    expect(res.status).toBe(201);
    expect(res.body.firstName).toBe("JUANA");
    expect(res.body.lastNamePaternal).toBe("PEREZ");
    expect(res.body.lastNameMaternal).toBe("GOMEZ");
    expect(res.body.documentNumber).toBe(docNumber);
    expect(res.body.gender).toBe("F");
    expect(res.body.createdBy).not.toBeNull();
    createdPatientIds.push(res.body.id);
  });

  it("POST /patients as RECEPCION returns 403 (write is ADMIN-only)", async () => {
    const res = await request(app.getHttpServer())
      .post("/patients")
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: uniqueDni(),
        firstName: "Carlos",
        lastNamePaternal: "Ramos",
      });
    expect(res.status).toBe(403);
  });

  it("POST /patients as DENTISTA returns 403", async () => {
    const res = await request(app.getHttpServer())
      .post("/patients")
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: uniqueDni(),
        firstName: "No",
        lastNamePaternal: "Puede",
      });
    expect(res.status).toBe(403);
  });

  it("GET /patients as RECEPCION and DENTISTA can list", async () => {
    const asReception = await request(app.getHttpServer())
      .get("/patients")
      .set("Authorization", `Bearer ${receptionToken}`);
    expect(asReception.status).toBe(200);
    const asDentist = await request(app.getHttpServer())
      .get("/patients")
      .set("Authorization", `Bearer ${dentistToken}`);
    expect(asDentist.status).toBe(200);
  });

  it("PATCH /patients as RECEPCION returns 403", async () => {
    const create = await request(app.getHttpServer())
      .post("/patients")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: uniqueDni(),
        firstName: "Target",
        lastNamePaternal: "Update",
      });
    expect(create.status).toBe(201);
    createdPatientIds.push(create.body.id);

    const res = await request(app.getHttpServer())
      .patch(`/patients/${create.body.id}`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ firstName: "otro" });
    expect(res.status).toBe(403);
  });

  it("POST /patients rejects an invalid DNI (400)", async () => {
    const res = await request(app.getHttpServer())
      .post("/patients")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: "1234ABC",
        firstName: "Bad",
        lastNamePaternal: "DNI",
      });
    expect(res.status).toBe(400);
  });

  it("POST /patients rejects an invalid PE mobile (400)", async () => {
    const res = await request(app.getHttpServer())
      .post("/patients")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: uniqueDni(),
        firstName: "Bad",
        lastNamePaternal: "Phone",
        phone: "12345",
      });
    expect(res.status).toBe(400);
  });

  it("POST /patients rejects a future birthDate (400)", async () => {
    const res = await request(app.getHttpServer())
      .post("/patients")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: uniqueDni(),
        firstName: "Future",
        lastNamePaternal: "Baby",
        birthDate: "2199-01-01",
      });
    expect(res.status).toBe(400);
  });

  it("POST /patients duplicate returns 409", async () => {
    const docNumber = uniqueDni();
    const first = await request(app.getHttpServer())
      .post("/patients")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        firstName: "Original",
        lastNamePaternal: "Uno",
      });
    expect(first.status).toBe(201);
    createdPatientIds.push(first.body.id);

    const dup = await request(app.getHttpServer())
      .post("/patients")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        firstName: "Otro",
        lastNamePaternal: "Duplicado",
      });
    expect(dup.status).toBe(409);
  });

  it("PATCH /patients/:id updates and deactivates", async () => {
    const docNumber = uniqueDni();
    const created = await request(app.getHttpServer())
      .post("/patients")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        firstName: "ToUpdate",
        lastNamePaternal: "Patient",
      });
    expect(created.status).toBe(201);
    createdPatientIds.push(created.body.id);

    const updated = await request(app.getHttpServer())
      .patch(`/patients/${created.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ firstName: "actualizado", phone: uniquePhone(), active: false });
    expect(updated.status).toBe(200);
    expect(updated.body.firstName).toBe("ACTUALIZADO");
    expect(updated.body.active).toBe(false);
  });

  it("GET /patients/:id from another clinic returns 404 (scoped)", async () => {
    const otherClinic = await prisma.clinic.create({
      data: { name: `Otra Clínica ${Date.now()}` },
    });
    const outsider = await prisma.patient.create({
      data: {
        clinicId: otherClinic.id,
        documentTypeId: dniType.id,
        documentNumber: uniqueDni(),
        firstName: "OUTSIDER",
        lastNamePaternal: "PATIENT",
      },
    });

    const res = await request(app.getHttpServer())
      .get(`/patients/${outsider.id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(404);

    await prisma.patient.delete({ where: { id: outsider.id } });
    await prisma.clinic.delete({ where: { id: otherClinic.id } });
  });
});
