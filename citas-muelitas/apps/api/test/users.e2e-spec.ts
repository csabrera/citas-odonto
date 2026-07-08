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

const uniqueRuc = () =>
  String(Math.floor(20_100_000_000 + Math.random() * 79_899_999_999));

describe("Users (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let adminUserId: string;
  const createdUserIds: string[] = [];
  let dniType: { id: string; code: string };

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
    expect(login.status).toBe(200);
    adminToken = login.body.accessToken;

    const me = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Authorization", `Bearer ${adminToken}`);
    adminUserId = me.body.id;
    const dt = await prisma.documentType.findUniqueOrThrow({ where: { code: "DNI" } });
    dniType = { id: dt.id, code: dt.code };
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.session.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.session.deleteMany({ where: { userId: adminUserId } });
    await app.close();
  });

  it("GET /users requires ADMIN (unauth → 401)", async () => {
    const res = await request(app.getHttpServer()).get("/users");
    expect(res.status).toBe(401);
  });

  it("GET /catalogs/roles returns seeded roles", async () => {
    const res = await request(app.getHttpServer())
      .get("/catalogs/roles")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.some((r: { code: string }) => r.code === "ADMIN")).toBe(true);
    expect(res.body.some((r: { code: string }) => r.code === "DENTISTA")).toBe(true);
  });

  it("POST /users creates with docNumber as initial password, uppercased names, mustChangePassword=true", async () => {
    const docNumber = uniqueDni();
    const create = await request(app.getHttpServer())
      .post("/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        firstName: "Ada",
        lastNamePaternal: "Lovelace",
        lastNameMaternal: "Byron",
        email: "ada@muelitas.local",
        roleCode: "DENTISTA",
      });
    expect(create.status).toBe(201);
    expect(create.body.role.code).toBe("DENTISTA");
    expect(create.body.firstName).toBe("ADA");
    expect(create.body.lastNamePaternal).toBe("LOVELACE");
    expect(create.body.lastNameMaternal).toBe("BYRON");
    expect(create.body.mustChangePassword).toBe(true);
    createdUserIds.push(create.body.id);

    const firstLogin = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ documentTypeCode: "DNI", documentNumber: docNumber, password: docNumber });
    expect(firstLogin.status).toBe(200);

    const me = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Authorization", `Bearer ${firstLogin.body.accessToken}`);
    expect(me.body.mustChangePassword).toBe(true);
  });

  it("POST /users rejects a DNI with letters or wrong length", async () => {
    const res = await request(app.getHttpServer())
      .post("/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: "ABC1234",
        firstName: "Bad",
        lastNamePaternal: "Doc",
        roleCode: "RECEPCION",
      });
    expect(res.status).toBe(400);
  });

  it("POST /users accepts a valid RUC", async () => {
    const rucNumber = uniqueRuc();
    const res = await request(app.getHttpServer())
      .post("/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "RUC",
        documentNumber: rucNumber,
        firstName: "Empresa",
        lastNamePaternal: "RUC",
        roleCode: "RECEPCION",
      });
    expect(res.status).toBe(201);
    expect(res.body.documentNumber).toBe(rucNumber);
    createdUserIds.push(res.body.id);
  });

  it("POST /users duplicated document returns 409", async () => {
    const docNumber = uniqueDni();
    const first = await request(app.getHttpServer())
      .post("/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        firstName: "Grace",
        lastNamePaternal: "Hopper",
        roleCode: "RECEPCION",
      });
    expect(first.status).toBe(201);
    createdUserIds.push(first.body.id);

    const dup = await request(app.getHttpServer())
      .post("/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        firstName: "Otro",
        lastNamePaternal: "Grace",
        roleCode: "RECEPCION",
      });
    expect(dup.status).toBe(409);
  });

  it("POST /auth/change-password rotates and clears mustChangePassword", async () => {
    const docNumber = uniqueDni();
    const create = await request(app.getHttpServer())
      .post("/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        firstName: "Alan",
        lastNamePaternal: "Turing",
        roleCode: "ASISTENTE",
      });
    expect(create.status).toBe(201);
    createdUserIds.push(create.body.id);

    const firstLogin = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ documentTypeCode: "DNI", documentNumber: docNumber, password: docNumber });
    expect(firstLogin.status).toBe(200);

    const change = await request(app.getHttpServer())
      .post("/auth/change-password")
      .set("Authorization", `Bearer ${firstLogin.body.accessToken}`)
      .send({ currentPassword: docNumber, newPassword: "MiClave.Nueva1" });
    expect(change.status).toBe(204);

    const me2 = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Authorization", `Bearer ${firstLogin.body.accessToken}`);
    expect(me2.body.mustChangePassword).toBe(false);

    const loginWithNew = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        password: "MiClave.Nueva1",
      });
    expect(loginWithNew.status).toBe(200);

    const loginWithOld = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ documentTypeCode: "DNI", documentNumber: docNumber, password: docNumber });
    expect(loginWithOld.status).toBe(401);
  });

  it("PATCH /users/:id/password without body resets to docNumber and re-arms mustChangePassword", async () => {
    const docNumber = uniqueDni();
    const create = await request(app.getHttpServer())
      .post("/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        firstName: "Rita",
        lastNamePaternal: "Levi",
        roleCode: "RECEPCION",
      });
    expect(create.status).toBe(201);
    createdUserIds.push(create.body.id);

    const firstLogin = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ documentTypeCode: "DNI", documentNumber: docNumber, password: docNumber });
    expect(firstLogin.status).toBe(200);

    await request(app.getHttpServer())
      .post("/auth/change-password")
      .set("Authorization", `Bearer ${firstLogin.body.accessToken}`)
      .send({ currentPassword: docNumber, newPassword: "Interim.Pass1" });

    const reset = await request(app.getHttpServer())
      .patch(`/users/${create.body.id}/password`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});
    expect(reset.status).toBe(204);

    const loginAgain = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ documentTypeCode: "DNI", documentNumber: docNumber, password: docNumber });
    expect(loginAgain.status).toBe(200);
    const meAgain = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Authorization", `Bearer ${loginAgain.body.accessToken}`);
    expect(meAgain.body.mustChangePassword).toBe(true);
  });

  it("PATCH /users/:id cannot self-deactivate", async () => {
    const res = await request(app.getHttpServer())
      .patch(`/users/${adminUserId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ active: false });
    expect(res.status).toBe(403);
  });

  it("GET /users/:id from another clinic returns 404 (scoped)", async () => {
    const otherClinic = await prisma.clinic.create({
      data: { name: `Otra Clínica ${Date.now()}` },
    });
    const adminRole = await prisma.role.findUniqueOrThrow({ where: { code: "ADMIN" } });
    const outsider = await prisma.user.create({
      data: {
        clinicId: otherClinic.id,
        documentTypeId: dniType.id,
        documentNumber: uniqueDni(),
        firstName: "OUTSIDER",
        lastNamePaternal: "ADMIN",
        passwordHash: "not-used",
        roleId: adminRole.id,
      },
    });

    const res = await request(app.getHttpServer())
      .get(`/users/${outsider.id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(404);

    await prisma.user.delete({ where: { id: outsider.id } });
    await prisma.clinic.delete({ where: { id: otherClinic.id } });
  });

  it("PATCH /users/:id blocks demoting the last ADMIN", async () => {
    const res = await request(app.getHttpServer())
      .patch(`/users/${adminUserId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ roleCode: "DENTISTA" });
    expect(res.status).toBe(403);
  });
});
