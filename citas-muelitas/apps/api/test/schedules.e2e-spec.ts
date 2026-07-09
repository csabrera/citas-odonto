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

describe("Schedules (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let receptionToken: string;
  let adminUserId: string;
  let dentistUserId: string;
  let branchId: string;
  const createdUserIds: string[] = [];
  const createdScheduleIds: string[] = [];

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
    return { token: login2.body.accessToken as string, id: created.body.id as string };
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
    dentistUserId = dentist.id;

    const branches = await request(app.getHttpServer())
      .get("/catalogs/branches")
      .set("Authorization", `Bearer ${adminToken}`);
    branchId = branches.body.find((b: { active: boolean }) => b.active).id;
  });

  afterAll(async () => {
    if (createdScheduleIds.length > 0) {
      await prisma.dentistSchedule.deleteMany({
        where: { id: { in: createdScheduleIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.session.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.session.deleteMany({ where: { userId: adminUserId } });
    await app.close();
  });

  it("POST /users/:id/schedules as ADMIN creates a schedule", async () => {
    const res = await request(app.getHttpServer())
      .post(`/users/${dentistUserId}/schedules`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ branchId, weekday: 1, startTime: "09:00", endTime: "13:00" });
    expect(res.status).toBe(201);
    expect(res.body.weekday).toBe(1);
    expect(res.body.startTime).toBe("09:00");
    createdScheduleIds.push(res.body.id);
  });

  it("POST as RECEPCION returns 403", async () => {
    const res = await request(app.getHttpServer())
      .post(`/users/${dentistUserId}/schedules`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ branchId, weekday: 2, startTime: "09:00", endTime: "13:00" });
    expect(res.status).toBe(403);
  });

  it("POST rejects end <= start (400)", async () => {
    const res = await request(app.getHttpServer())
      .post(`/users/${dentistUserId}/schedules`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ branchId, weekday: 3, startTime: "14:00", endTime: "13:00" });
    expect(res.status).toBe(400);
  });

  it("POST rejects overlap same weekday same dentist (409)", async () => {
    const ok = await request(app.getHttpServer())
      .post(`/users/${dentistUserId}/schedules`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ branchId, weekday: 4, startTime: "09:00", endTime: "13:00" });
    expect(ok.status).toBe(201);
    createdScheduleIds.push(ok.body.id);

    const conflict = await request(app.getHttpServer())
      .post(`/users/${dentistUserId}/schedules`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ branchId, weekday: 4, startTime: "12:30", endTime: "18:00" });
    expect(conflict.status).toBe(409);

    // Adjacent range 13:00-18:00 should be allowed
    const adjacent = await request(app.getHttpServer())
      .post(`/users/${dentistUserId}/schedules`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ branchId, weekday: 4, startTime: "13:00", endTime: "18:00" });
    expect(adjacent.status).toBe(201);
    createdScheduleIds.push(adjacent.body.id);
  });

  it("POST with non-DENTISTA user returns 400", async () => {
    const res = await request(app.getHttpServer())
      .post(`/users/${adminUserId}/schedules`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ branchId, weekday: 1, startTime: "09:00", endTime: "13:00" });
    expect(res.status).toBe(400);
  });

  it("GET is open to any authenticated role", async () => {
    const res = await request(app.getHttpServer())
      .get(`/users/${dentistUserId}/schedules`)
      .set("Authorization", `Bearer ${receptionToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it("PATCH updates a schedule; DELETE removes it", async () => {
    const created = await request(app.getHttpServer())
      .post(`/users/${dentistUserId}/schedules`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ branchId, weekday: 6, startTime: "08:00", endTime: "12:00" });
    createdScheduleIds.push(created.body.id);

    const patched = await request(app.getHttpServer())
      .patch(`/schedules/${created.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ endTime: "13:00" });
    expect(patched.status).toBe(200);
    expect(patched.body.endTime).toBe("13:00");

    const del = await request(app.getHttpServer())
      .delete(`/schedules/${created.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(del.status).toBe(204);
  });
});
