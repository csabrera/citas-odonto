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

describe("Invoices (e2e)", () => {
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
  let paymentMethods: Array<{ id: string; code: string; requiresReference: boolean }>;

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
        firstName: `INV_${roleCode}`,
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

  const createPatient = async (): Promise<string> => {
    const dni = uniqueDni();
    const res = await request(app.getHttpServer())
      .post("/patients")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        documentTypeCode: "DNI",
        documentNumber: dni,
        firstName: "INV_PACIENTE",
        lastNamePaternal: "PRUEBA",
      });
    createdPatientIds.push(res.body.id);
    return res.body.id;
  };

  const createFinalizedEncounter = async (
    unitPrice: string,
    quantity = 1
  ): Promise<string> => {
    const encRes = await request(app.getHttpServer())
      .post("/encounters")
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ patientId, dentistId, branchId });
    createdEncounterIds.push(encRes.body.id);

    await request(app.getHttpServer())
      .patch(`/encounters/${encRes.body.id}/status`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ status: "EN_ATENCION" });

    await request(app.getHttpServer())
      .post(`/encounters/${encRes.body.id}/services`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ serviceId, quantity, unitPrice });

    await request(app.getHttpServer())
      .patch(`/encounters/${encRes.body.id}/status`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ status: "FINALIZADO" });

    return encRes.body.id;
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

    patientId = await createPatient();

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

  it("GET /catalogs/payment-methods returns active methods including EFECTIVO", async () => {
    expect(paymentMethods.length).toBeGreaterThan(0);
    expect(paymentMethods.some((m) => m.code === "EFECTIVO")).toBe(true);
  });

  it("Cannot emit invoice for non-finalized encounter (400)", async () => {
    const encRes = await request(app.getHttpServer())
      .post("/encounters")
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ patientId, dentistId, branchId });
    createdEncounterIds.push(encRes.body.id);

    const res = await request(app.getHttpServer())
      .post(`/encounters/${encRes.body.id}/invoice`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ documentType: "RECIBO" });
    expect(res.status).toBe(400);
  });

  it("Emit RECIBO from finalized encounter; snapshot items + IGV incluido", async () => {
    const encId = await createFinalizedEncounter("118.00", 1);

    const res = await request(app.getHttpServer())
      .post(`/encounters/${encId}/invoice`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ documentType: "RECIBO" });
    expect(res.status).toBe(201);
    createdInvoiceIds.push(res.body.id);

    expect(res.body.documentType).toBe("RECIBO");
    expect(res.body.series).toBe("R001");
    expect(res.body.total).toBe("118.00");
    expect(res.body.subtotal).toBe("100.00");
    expect(res.body.taxAmount).toBe("18.00");
    expect(res.body.balance).toBe("118.00");
    expect(res.body.paidAmount).toBe("0.00");
    expect(res.body.items.length).toBe(1);
    expect(res.body.items[0].unitPrice).toBe("118.00");
  });

  it("Cannot emit twice on same encounter (409)", async () => {
    const encId = await createFinalizedEncounter("50.00", 2);

    const first = await request(app.getHttpServer())
      .post(`/encounters/${encId}/invoice`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ documentType: "BOLETA" });
    expect(first.status).toBe(201);
    createdInvoiceIds.push(first.body.id);
    expect(first.body.total).toBe("100.00");
    expect(first.body.series).toBe("B001");

    const dup = await request(app.getHttpServer())
      .post(`/encounters/${encId}/invoice`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ documentType: "RECIBO" });
    expect(dup.status).toBe(409);
  });

  it("Discount PERCENT reduces total; partial + final payment closes balance", async () => {
    const encId = await createFinalizedEncounter("200.00", 1);

    const inv = await request(app.getHttpServer())
      .post(`/encounters/${encId}/invoice`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({
        documentType: "RECIBO",
        discountType: "PERCENT",
        discountValue: "10",
        discountReason: "Cliente frecuente",
      });
    expect(inv.status).toBe(201);
    createdInvoiceIds.push(inv.body.id);
    expect(inv.body.discountAmount).toBe("20.00");
    expect(inv.body.total).toBe("180.00");

    const efectivo = paymentMethods.find((m) => m.code === "EFECTIVO")!;
    const yape = paymentMethods.find((m) => m.code === "YAPE")!;

    const partial = await request(app.getHttpServer())
      .post(`/invoices/${inv.body.id}/payments`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ paymentMethodId: efectivo.id, amount: "50.00" });
    expect(partial.status).toBe(201);
    expect(partial.body.paidAmount).toBe("50.00");
    expect(partial.body.balance).toBe("130.00");

    // Yape requires reference
    const noRef = await request(app.getHttpServer())
      .post(`/invoices/${inv.body.id}/payments`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ paymentMethodId: yape.id, amount: "130.00" });
    expect(noRef.status).toBe(400);

    const final = await request(app.getHttpServer())
      .post(`/invoices/${inv.body.id}/payments`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ paymentMethodId: yape.id, amount: "130.00", reference: "OP-98765" });
    expect(final.status).toBe(201);
    expect(final.body.balance).toBe("0.00");

    // Cannot overcharge
    const over = await request(app.getHttpServer())
      .post(`/invoices/${inv.body.id}/payments`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ paymentMethodId: efectivo.id, amount: "10.00" });
    expect(over.status).toBe(400);
  });

  it("Only ADMIN can void invoice; must void payments first", async () => {
    const encId = await createFinalizedEncounter("40.00", 1);

    const inv = await request(app.getHttpServer())
      .post(`/encounters/${encId}/invoice`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ documentType: "RECIBO" });
    createdInvoiceIds.push(inv.body.id);

    const efectivo = paymentMethods.find((m) => m.code === "EFECTIVO")!;
    const pay = await request(app.getHttpServer())
      .post(`/invoices/${inv.body.id}/payments`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ paymentMethodId: efectivo.id, amount: "40.00" });
    expect(pay.status).toBe(201);
    const paymentId = pay.body.payments[0].id;

    // RECEPCION cannot void invoice
    const bad = await request(app.getHttpServer())
      .post(`/invoices/${inv.body.id}/void`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ voidReason: "prueba" });
    expect(bad.status).toBe(403);

    // ADMIN cannot void while there is an active payment
    const blocked = await request(app.getHttpServer())
      .post(`/invoices/${inv.body.id}/void`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ voidReason: "duplicado" });
    expect(blocked.status).toBe(400);

    // Only ADMIN can void payment
    const badVoidPay = await request(app.getHttpServer())
      .post(`/invoices/${inv.body.id}/payments/${paymentId}/void`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ voidReason: "reversa" });
    expect(badVoidPay.status).toBe(403);

    const voidPay = await request(app.getHttpServer())
      .post(`/invoices/${inv.body.id}/payments/${paymentId}/void`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ voidReason: "reversa" });
    expect(voidPay.status).toBe(201);
    expect(voidPay.body.paidAmount).toBe("0.00");
    expect(voidPay.body.balance).toBe("40.00");

    // Now can void the invoice
    const voided = await request(app.getHttpServer())
      .post(`/invoices/${inv.body.id}/void`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ voidReason: "duplicado" });
    expect(voided.status).toBe(201);
    expect(voided.body.status).toBe("ANULADA");

    // Cannot pay on voided invoice
    const late = await request(app.getHttpServer())
      .post(`/invoices/${inv.body.id}/payments`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ paymentMethodId: efectivo.id, amount: "10.00" });
    expect(late.status).toBe(400);
  });

  it("Correlativo increments per series", async () => {
    const enc1 = await createFinalizedEncounter("30.00", 1);
    const inv1 = await request(app.getHttpServer())
      .post(`/encounters/${enc1}/invoice`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ documentType: "FACTURA" });
    createdInvoiceIds.push(inv1.body.id);

    const enc2 = await createFinalizedEncounter("30.00", 1);
    const inv2 = await request(app.getHttpServer())
      .post(`/encounters/${enc2}/invoice`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ documentType: "FACTURA" });
    createdInvoiceIds.push(inv2.body.id);

    expect(inv2.body.series).toBe("F001");
    expect(inv2.body.number).toBe(inv1.body.number + 1);
  });

  it("GET /invoices with filters lists issued invoices", async () => {
    const res = await request(app.getHttpServer())
      .get(`/invoices?patientId=${patientId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
  });
});
