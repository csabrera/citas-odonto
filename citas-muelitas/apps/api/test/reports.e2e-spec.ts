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

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

describe("Reports (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let adminUserId: string;
  let receptionToken: string;
  let dentistToken: string;
  let dentistId: string;
  let branchId: string;
  let serviceId: string;
  let patientId: string;
  let paymentMethods: Array<{ id: string; code: string }>;

  const createdUserIds: string[] = [];
  const createdEncounterIds: string[] = [];
  const createdInvoiceIds: string[] = [];
  const createdPatientIds: string[] = [];

  const createUserByAdmin = async (roleCode: string) => {
    const docNumber = uniqueDni();
    const created = await request(app.getHttpServer())
      .post("/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: docNumber,
        firstName: `RPT_${roleCode}`,
        lastNamePaternal: "USER",
        roleCode,
      });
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

  const createFinalizedEncounter = async (unitPrice: string): Promise<string> => {
    const enc = await request(app.getHttpServer())
      .post("/encounters")
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ patientId, dentistId, branchId });
    createdEncounterIds.push(enc.body.id);
    await request(app.getHttpServer())
      .patch(`/encounters/${enc.body.id}/status`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ status: "EN_ATENCION" });
    await request(app.getHttpServer())
      .post(`/encounters/${enc.body.id}/services`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ serviceId, quantity: 1, unitPrice });
    await request(app.getHttpServer())
      .patch(`/encounters/${enc.body.id}/status`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ status: "FINALIZADO" });
    return enc.body.id;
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
    dentistId = dentist.id;

    const branches = await request(app.getHttpServer())
      .get("/catalogs/branches")
      .set("Authorization", `Bearer ${adminToken}`);
    branchId = branches.body.find((b: { active: boolean }) => b.active).id;

    const services = await request(app.getHttpServer())
      .get("/services?active=true")
      .set("Authorization", `Bearer ${adminToken}`);
    serviceId = services.body[0].id;

    const dni = uniqueDni();
    const p = await request(app.getHttpServer())
      .post("/patients")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: dni,
        firstName: "RPT_PACIENTE",
        lastNamePaternal: "TEST",
      });
    patientId = p.body.id;
    createdPatientIds.push(patientId);

    const methods = await request(app.getHttpServer())
      .get("/catalogs/payment-methods")
      .set("Authorization", `Bearer ${adminToken}`);
    paymentMethods = methods.body;
  });

  afterAll(async () => {
    if (createdInvoiceIds.length > 0) {
      await prisma.payment.deleteMany({
        where: { invoiceId: { in: createdInvoiceIds } },
      });
      await prisma.invoiceItem.deleteMany({
        where: { invoiceId: { in: createdInvoiceIds } },
      });
      await prisma.invoice.deleteMany({ where: { id: { in: createdInvoiceIds } } });
    }
    if (createdEncounterIds.length > 0) {
      await prisma.encounterService.deleteMany({
        where: { encounterId: { in: createdEncounterIds } },
      });
      await prisma.encounter.deleteMany({
        where: { id: { in: createdEncounterIds } },
      });
    }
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

  it("RECEPCION cannot access reports (403)", async () => {
    const res = await request(app.getHttpServer())
      .get(`/reports/summary?from=${todayIso()}&to=${todayIso()}`)
      .set("Authorization", `Bearer ${receptionToken}`);
    expect(res.status).toBe(403);
  });

  it("Summary + revenue + payment methods + top services + top dentists work end-to-end", async () => {
    // Prepare data: 2 encounters/invoices in the same day, mixed payments
    const enc1 = await createFinalizedEncounter("118.00");
    const inv1 = await request(app.getHttpServer())
      .post(`/encounters/${enc1}/invoice`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ documentType: "RECIBO" });
    createdInvoiceIds.push(inv1.body.id);

    const enc2 = await createFinalizedEncounter("59.00");
    const inv2 = await request(app.getHttpServer())
      .post(`/encounters/${enc2}/invoice`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ documentType: "RECIBO" });
    createdInvoiceIds.push(inv2.body.id);

    const efectivo = paymentMethods.find((m) => m.code === "EFECTIVO")!;
    const yape = paymentMethods.find((m) => m.code === "YAPE")!;

    await request(app.getHttpServer())
      .post(`/invoices/${inv1.body.id}/payments`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ paymentMethodId: efectivo.id, amount: "118.00" });
    await request(app.getHttpServer())
      .post(`/invoices/${inv2.body.id}/payments`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ paymentMethodId: yape.id, amount: "30.00", reference: "OP-123" });

    const range = { from: todayIso(), to: todayIso() };

    // Summary
    const summary = await request(app.getHttpServer())
      .get(`/reports/summary?from=${range.from}&to=${range.to}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(summary.status).toBe(200);
    expect(Number(summary.body.emitido)).toBeGreaterThanOrEqual(177);
    expect(Number(summary.body.cobrado)).toBeGreaterThanOrEqual(148);
    expect(summary.body.comprobantesEmitidos).toBeGreaterThanOrEqual(2);

    // Revenue day
    const revenue = await request(app.getHttpServer())
      .get(`/reports/revenue?from=${range.from}&to=${range.to}&groupBy=day`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(revenue.status).toBe(200);
    expect(revenue.body.groupBy).toBe("day");
    expect(revenue.body.points.length).toBeGreaterThanOrEqual(1);
    const todayPoint = revenue.body.points.find((p: { bucket: string }) => p.bucket === range.from);
    expect(todayPoint).toBeDefined();
    expect(Number(todayPoint.emitido)).toBeGreaterThan(0);

    // Payment methods
    const methods = await request(app.getHttpServer())
      .get(`/reports/payment-methods?from=${range.from}&to=${range.to}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(methods.status).toBe(200);
    const codes = methods.body.items.map((i: { code: string }) => i.code);
    expect(codes).toContain("EFECTIVO");
    expect(codes).toContain("YAPE");
    const totalPercent = methods.body.items.reduce(
      (a: number, i: { percentage: number }) => a + i.percentage,
      0
    );
    expect(totalPercent).toBeGreaterThan(90);

    // Top services
    const topSvc = await request(app.getHttpServer())
      .get(`/reports/top-services?from=${range.from}&to=${range.to}&limit=5`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(topSvc.status).toBe(200);
    expect(topSvc.body.items.length).toBeGreaterThan(0);
    expect(Number(topSvc.body.items[0].amount)).toBeGreaterThan(0);

    // Top dentists
    const topDentists = await request(app.getHttpServer())
      .get(`/reports/top-dentists?from=${range.from}&to=${range.to}&limit=5`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(topDentists.status).toBe(200);
    expect(topDentists.body.items.length).toBeGreaterThan(0);
    expect(Number(topDentists.body.items[0].producedAmount)).toBeGreaterThan(0);
  });

  it("Invalid date range returns 400", async () => {
    const res = await request(app.getHttpServer())
      .get("/reports/summary?from=2026-01-10&to=2026-01-05")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
  });

  it("Empty range returns zeroed summary", async () => {
    // Range in the past with no data
    const res = await request(app.getHttpServer())
      .get("/reports/summary?from=2020-01-01&to=2020-01-01")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.emitido).toBe("0.00");
    expect(res.body.cobrado).toBe("0.00");
    expect(res.body.comprobantesEmitidos).toBe(0);
  });
});
