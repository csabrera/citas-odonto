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

const uniqueCode = (prefix: string) =>
  `${prefix}_${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

describe("Services (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let dentistToken: string;
  let adminUserId: string;
  const createdUserIds: string[] = [];
  const createdCategoryIds: string[] = [];
  const createdServiceIds: string[] = [];
  let seedCategoryId: string;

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

    const cats = await request(app.getHttpServer())
      .get("/service-categories")
      .set("Authorization", `Bearer ${adminToken}`);
    seedCategoryId = cats.body[0].id;
  });

  afterAll(async () => {
    if (createdServiceIds.length > 0) {
      await prisma.service.deleteMany({ where: { id: { in: createdServiceIds } } });
    }
    if (createdCategoryIds.length > 0) {
      await prisma.serviceCategory.deleteMany({ where: { id: { in: createdCategoryIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.session.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.session.deleteMany({ where: { userId: adminUserId } });
    await app.close();
  });

  it("GET /service-categories returns seeded categories to any auth user", async () => {
    const res = await request(app.getHttpServer())
      .get("/service-categories")
      .set("Authorization", `Bearer ${dentistToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0]).toHaveProperty("code");
  });

  it("POST /service-categories as DENTISTA returns 403", async () => {
    const res = await request(app.getHttpServer())
      .post("/service-categories")
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ name: "Test Category" });
    expect(res.status).toBe(403);
  });

  it("POST /service-categories as ADMIN auto-generates a CAT-XX code", async () => {
    const created = await request(app.getHttpServer())
      .post("/service-categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: `TEST CATEGORY ${uniqueCode("X")}` });
    expect(created.status).toBe(201);
    expect(created.body.code).toMatch(/^CAT-\d{2,}$/);
    createdCategoryIds.push(created.body.id);
  });

  it("GET /services returns seeded services with category info", async () => {
    const res = await request(app.getHttpServer())
      .get("/services")
      .set("Authorization", `Bearer ${dentistToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0].category).toBeDefined();
    expect(res.body[0].basePrice).toMatch(/^\d+\.\d{2}$/);
  });

  it("POST /services as ADMIN auto-generates a SRV-XXXX code and formats price", async () => {
    const res = await request(app.getHttpServer())
      .post("/services")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Servicio Test",
        categoryId: seedCategoryId,
        estimatedDurationMinutes: 45,
        basePrice: "199.5",
      });
    expect(res.status).toBe(201);
    expect(res.body.code).toMatch(/^SRV-\d{4,}$/);
    expect(res.body.basePrice).toBe("199.50");
    expect(res.body.estimatedDurationMinutes).toBe(45);
    createdServiceIds.push(res.body.id);
  });

  it("POST /services rejects negative price (400)", async () => {
    const res = await request(app.getHttpServer())
      .post("/services")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Precio negativo",
        categoryId: seedCategoryId,
        estimatedDurationMinutes: 30,
        basePrice: "-10",
      });
    expect(res.status).toBe(400);
  });

  it("POST /services rejects duration out of range (400)", async () => {
    const res = await request(app.getHttpServer())
      .post("/services")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Muy largo",
        categoryId: seedCategoryId,
        estimatedDurationMinutes: 1000,
        basePrice: "100",
      });
    expect(res.status).toBe(400);
  });

  it("POST /services as DENTISTA returns 403", async () => {
    const res = await request(app.getHttpServer())
      .post("/services")
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({
        name: "No Permitido",
        categoryId: seedCategoryId,
        estimatedDurationMinutes: 30,
        basePrice: "50",
      });
    expect(res.status).toBe(403);
  });

  it("PATCH /services updates without touching the code", async () => {
    const created = await request(app.getHttpServer())
      .post("/services")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Servicio Original",
        categoryId: seedCategoryId,
        estimatedDurationMinutes: 30,
        basePrice: "80",
      });
    createdServiceIds.push(created.body.id);
    const originalCode = created.body.code;

    const updated = await request(app.getHttpServer())
      .patch(`/services/${created.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Actualizado", basePrice: "99.99" });
    expect(updated.status).toBe(200);
    expect(updated.body.name).toBe("Actualizado");
    expect(updated.body.basePrice).toBe("99.99");
    expect(updated.body.code).toBe(originalCode);
  });

  it("GET /services filters by categoryId", async () => {
    const res = await request(app.getHttpServer())
      .get(`/services?categoryId=${seedCategoryId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    for (const s of res.body) {
      expect(s.category.id).toBe(seedCategoryId);
    }
  });

  it("PATCH /service-categories cannot deactivate a category with active services", async () => {
    const withServices = seedCategoryId;
    const res = await request(app.getHttpServer())
      .patch(`/service-categories/${withServices}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ active: false });
    expect(res.status).toBe(400);
  });
});
