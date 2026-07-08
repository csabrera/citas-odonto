import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require("supertest");
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";

const ADMIN_DOC_TYPE = process.env.SEED_ADMIN_DOCUMENT_TYPE ?? "DNI";
const ADMIN_DOC_NUMBER = process.env.SEED_ADMIN_DOCUMENT_NUMBER ?? "12345678";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "Admin.Muelitas.2026";

describe("Auth (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    const admin = await prisma.user.findFirst({
      where: { documentNumber: ADMIN_DOC_NUMBER },
    });
    if (admin) {
      await prisma.session.deleteMany({ where: { userId: admin.id } });
    }
    await app.close();
  });

  it("GET /catalogs/document-types is public and returns DNI", async () => {
    const res = await request(app.getHttpServer()).get("/catalogs/document-types");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.some((t: { code: string }) => t.code === "DNI")).toBe(true);
  });

  it("GET /auth/me without token returns 401", async () => {
    const res = await request(app.getHttpServer()).get("/auth/me");
    expect(res.status).toBe(401);
  });

  it("POST /auth/login validates payload shape", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ documentTypeCode: "", documentNumber: "", password: "" });
    expect(res.status).toBe(400);
  });

  it("POST /auth/login with bad password returns 401", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        documentTypeCode: ADMIN_DOC_TYPE,
        documentNumber: ADMIN_DOC_NUMBER,
        password: "wrong-password-xxx",
      });
    expect(res.status).toBe(401);
  });

  it("login → me → refresh → logout end-to-end", async () => {
    const login = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        documentTypeCode: ADMIN_DOC_TYPE,
        documentNumber: ADMIN_DOC_NUMBER,
        password: ADMIN_PASSWORD,
      });
    expect(login.status).toBe(200);
    expect(login.body.accessToken).toBeTruthy();
    expect(login.body.refreshToken).toBeTruthy();

    const me = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Authorization", `Bearer ${login.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.role.code).toBe("ADMIN");
    expect(me.body.documentType.code).toBe(ADMIN_DOC_TYPE);
    expect(me.body.documentNumber).toBe(ADMIN_DOC_NUMBER);
    expect(me.body.lastNamePaternal).toBeDefined();
    expect(typeof me.body.mustChangePassword).toBe("boolean");

    const refresh = await request(app.getHttpServer())
      .post("/auth/refresh")
      .send({ refreshToken: login.body.refreshToken });
    expect(refresh.status).toBe(200);
    expect(refresh.body.accessToken).toBeTruthy();
    expect(refresh.body.refreshToken).toBeTruthy();
    expect(refresh.body.refreshToken).not.toBe(login.body.refreshToken);

    const reuseOld = await request(app.getHttpServer())
      .post("/auth/refresh")
      .send({ refreshToken: login.body.refreshToken });
    expect(reuseOld.status).toBe(401);

    const logout = await request(app.getHttpServer())
      .post("/auth/logout")
      .send({ refreshToken: refresh.body.refreshToken });
    expect(logout.status).toBe(204);

    const afterLogout = await request(app.getHttpServer())
      .post("/auth/refresh")
      .send({ refreshToken: refresh.body.refreshToken });
    expect(afterLogout.status).toBe(401);
  });
});
