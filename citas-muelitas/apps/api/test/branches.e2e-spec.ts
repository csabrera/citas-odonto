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

const uniqueName = (prefix: string) =>
  `${prefix} ${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

describe("Branches (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let receptionToken: string;
  let adminUserId: string;
  const createdBranchIds: string[] = [];
  const createdUserIds: string[] = [];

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
    receptionToken = await createUserByAdmin("RECEPCION");
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.session.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    if (createdBranchIds.length > 0) {
      await prisma.branch.deleteMany({ where: { id: { in: createdBranchIds } } });
    }
    await prisma.session.deleteMany({ where: { userId: adminUserId } });
    await app.close();
  });

  it("GET /branches requires ADMIN — RECEPCION gets 403", async () => {
    const res = await request(app.getHttpServer())
      .get("/branches")
      .set("Authorization", `Bearer ${receptionToken}`);
    expect(res.status).toBe(403);
  });

  it("GET /branches returns seeded branches with userCount", async () => {
    const res = await request(app.getHttpServer())
      .get("/branches")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.some((b: { name: string }) => b.name === "Sede Principal")).toBe(true);
    expect(res.body.some((b: { name: string }) => b.name === "Sede Norte")).toBe(true);
    for (const b of res.body) {
      expect(typeof b.userCount).toBe("number");
    }
  });

  it("POST /branches as ADMIN creates and rejects duplicated name", async () => {
    const name = uniqueName("Sede");
    const created = await request(app.getHttpServer())
      .post("/branches")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name, address: "Direccion X" });
    expect(created.status).toBe(201);
    expect(created.body.name).toBe(name);
    expect(created.body.active).toBe(true);
    createdBranchIds.push(created.body.id);

    const dup = await request(app.getHttpServer())
      .post("/branches")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name });
    expect(dup.status).toBe(409);
  });

  it("PATCH /branches/:id/active=false blocks when active users are assigned", async () => {
    const name = uniqueName("Sede");
    const created = await request(app.getHttpServer())
      .post("/branches")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name });
    createdBranchIds.push(created.body.id);
    const branchId = created.body.id as string;

    const docNumber = uniqueDni();
    const user = await request(app.getHttpServer())
      .post("/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        firstName: "TEST",
        lastNamePaternal: "SEDE",
        roleCode: "DENTISTA",
        branchId,
      });
    expect(user.status).toBe(201);
    createdUserIds.push(user.body.id);

    const blocked = await request(app.getHttpServer())
      .patch(`/branches/${branchId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ active: false });
    expect(blocked.status).toBe(400);

    await request(app.getHttpServer())
      .patch(`/users/${user.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ active: false });

    const nowOk = await request(app.getHttpServer())
      .patch(`/branches/${branchId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ active: false });
    expect(nowOk.status).toBe(200);
    expect(nowOk.body.active).toBe(false);
  });

  it("GET /users filters by branchId", async () => {
    const name = uniqueName("Sede");
    const branch = await request(app.getHttpServer())
      .post("/branches")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name });
    createdBranchIds.push(branch.body.id);
    const branchId = branch.body.id as string;

    const docNumber = uniqueDni();
    const user = await request(app.getHttpServer())
      .post("/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        firstName: "FILTER",
        lastNamePaternal: "USER",
        roleCode: "DENTISTA",
        branchId,
      });
    createdUserIds.push(user.body.id);

    const list = await request(app.getHttpServer())
      .get(`/users?branchId=${branchId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(list.status).toBe(200);
    expect(list.body.every((u: { branch: { id: string } | null }) => u.branch?.id === branchId)).toBe(
      true
    );
    expect(list.body.some((u: { id: string }) => u.id === user.body.id)).toBe(true);
  });

  it("GET /branches/:id from another clinic returns 404 (scoped)", async () => {
    const otherClinic = await prisma.clinic.create({
      data: { name: `Otra Clínica ${Date.now()}` },
    });
    const outsider = await prisma.branch.create({
      data: { clinicId: otherClinic.id, name: "Outsider Branch" },
    });

    const res = await request(app.getHttpServer())
      .get(`/branches/${outsider.id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(404);

    await prisma.branch.delete({ where: { id: outsider.id } });
    await prisma.clinic.delete({ where: { id: otherClinic.id } });
  });
});
