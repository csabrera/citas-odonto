import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

const ADMIN_DOC_TYPE = process.env.SEED_ADMIN_DOCUMENT_TYPE ?? "DNI";
const ADMIN_DOC_NUMBER = process.env.SEED_ADMIN_DOCUMENT_NUMBER ?? "12345678";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "Admin.Muelitas.2026";

describe("Dashboard (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let adminUserId: string;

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
  });

  afterAll(async () => {
    await prisma.session.deleteMany({ where: { userId: adminUserId } });
    await app.close();
  });

  it("GET /dashboard/kpis requires auth (401)", async () => {
    const res = await request(app.getHttpServer()).get("/dashboard/kpis");
    expect(res.status).toBe(401);
  });

  it("GET /dashboard/kpis returns the full KPI structure", async () => {
    const res = await request(app.getHttpServer())
      .get("/dashboard/kpis")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);

    const body = res.body;
    expect(body.patients).toBeDefined();
    expect(typeof body.patients.total).toBe("number");
    expect(typeof body.patients.active).toBe("number");
    expect(typeof body.patients.newThisMonth).toBe("number");
    expect(typeof body.patients.birthdaysTodayCount).toBe("number");
    expect(Array.isArray(body.patients.birthdaysToday)).toBe(true);

    expect(body.staff).toBeDefined();
    expect(typeof body.staff.totalActive).toBe("number");
    expect(Array.isArray(body.staff.byRole)).toBe(true);
    expect(body.staff.byRole.some((r: { code: string }) => r.code === "ADMIN")).toBe(true);

    expect(body.services).toBeDefined();
    expect(typeof body.services.totalActive).toBe("number");
    expect(Array.isArray(body.services.byCategory)).toBe(true);
    expect(body.services.byCategory.length).toBeGreaterThan(0);

    expect(body.pending).toBeDefined();
    expect(typeof body.pending.usersWithPasswordChangeDue).toBe("number");

    expect(typeof body.generatedAt).toBe("string");
  });

  it("GET /dashboard/kpis scopes counts to the caller's clinic", async () => {
    const otherClinic = await prisma.clinic.create({
      data: { name: `Otra Clínica Dashboard ${Date.now()}` },
    });
    const dt = await prisma.documentType.findUniqueOrThrow({ where: { code: "DNI" } });
    const outsider = await prisma.patient.create({
      data: {
        clinicId: otherClinic.id,
        documentTypeId: dt.id,
        documentNumber: String(Math.floor(20_000_000 + Math.random() * 79_999_999)).padStart(8, "0"),
        firstName: "SHOULD",
        lastNamePaternal: "NOT",
        lastNameMaternal: "APPEAR",
      },
    });

    const res = await request(app.getHttpServer())
      .get("/dashboard/kpis")
      .set("Authorization", `Bearer ${adminToken}`);

    const containsOutsider = res.body.patients.birthdaysToday.some(
      (p: { id: string }) => p.id === outsider.id
    );
    expect(containsOutsider).toBe(false);

    await prisma.patient.delete({ where: { id: outsider.id } });
    await prisma.clinic.delete({ where: { id: otherClinic.id } });
  });
});
