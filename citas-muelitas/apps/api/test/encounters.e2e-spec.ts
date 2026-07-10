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

describe("Encounters (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let adminUserId: string;
  let receptionToken: string;
  let asistenteToken: string;
  let dentistToken: string;
  let dentistUserId: string;
  let otherDentistToken: string;
  let otherDentistUserId: string;
  let branchId: string;
  let serviceId: string;
  let patientId: string;
  const createdUserIds: string[] = [];
  const createdEncounterIds: string[] = [];
  const createdPatientIds: string[] = [];
  const createdAppointmentIds: string[] = [];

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
    await request(app.getHttpServer())
      .post("/auth/login")
      .send({ documentTypeCode: "DNI", documentNumber: docNumber, password: docNumber });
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
        firstName: "ENC_PACIENTE",
        lastNamePaternal: "PRUEBA",
      });
    expect(res.status).toBe(201);
    createdPatientIds.push(res.body.id);
    return res.body.id;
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
    const asistente = await createUserByAdmin("ASISTENTE");
    asistenteToken = asistente.token;
    const dentist = await createUserByAdmin("DENTISTA");
    dentistToken = dentist.token;
    dentistUserId = dentist.id;
    const otherDentist = await createUserByAdmin("DENTISTA");
    otherDentistToken = otherDentist.token;
    otherDentistUserId = otherDentist.id;

    const branches = await request(app.getHttpServer())
      .get("/catalogs/branches")
      .set("Authorization", `Bearer ${adminToken}`);
    branchId = branches.body.find((b: { active: boolean }) => b.active).id;

    const services = await request(app.getHttpServer())
      .get("/services?active=true")
      .set("Authorization", `Bearer ${adminToken}`);
    serviceId = services.body[0].id;

    patientId = await createPatient();
  });

  afterAll(async () => {
    if (createdEncounterIds.length > 0) {
      await prisma.encounterService.deleteMany({
        where: { encounterId: { in: createdEncounterIds } },
      });
      await prisma.encounter.deleteMany({
        where: { id: { in: createdEncounterIds } },
      });
    }
    if (createdAppointmentIds.length > 0) {
      await prisma.appointment.deleteMany({
        where: { id: { in: createdAppointmentIds } },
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

  it("POST /encounters as RECEPCION creates a check-in", async () => {
    const res = await request(app.getHttpServer())
      .post("/encounters")
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ patientId, dentistId: dentistUserId, branchId, chiefComplaint: "Dolor molar" });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("RECEPCIONADO");
    expect(res.body.patient.id).toBe(patientId);
    createdEncounterIds.push(res.body.id);
  });

  it("POST /encounters as DENTISTA returns 403", async () => {
    const res = await request(app.getHttpServer())
      .post("/encounters")
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ patientId, dentistId: dentistUserId, branchId });
    expect(res.status).toBe(403);
  });

  it("POST /encounters with non-DENTISTA dentistId returns 400", async () => {
    const res = await request(app.getHttpServer())
      .post("/encounters")
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ patientId, dentistId: adminUserId, branchId });
    expect(res.status).toBe(400);
  });

  it("Full transition RECEPCIONADO → EN_TRIAJE → EN_ATENCION → FINALIZADO with RBAC + service snapshot", async () => {
    const created = await request(app.getHttpServer())
      .post("/encounters")
      .set("Authorization", `Bearer ${asistenteToken}`)
      .send({ patientId, dentistId: dentistUserId, branchId });
    expect(created.status).toBe(201);
    const encounterId = created.body.id;
    createdEncounterIds.push(encounterId);

    // ASISTENTE moves to EN_TRIAJE
    const t1 = await request(app.getHttpServer())
      .patch(`/encounters/${encounterId}/status`)
      .set("Authorization", `Bearer ${asistenteToken}`)
      .send({ status: "EN_TRIAJE" });
    expect(t1.status).toBe(200);
    expect(t1.body.status).toBe("EN_TRIAJE");
    expect(t1.body.triagedAt).not.toBeNull();

    // ASISTENTE cannot move to EN_ATENCION
    const t2Bad = await request(app.getHttpServer())
      .patch(`/encounters/${encounterId}/status`)
      .set("Authorization", `Bearer ${asistenteToken}`)
      .send({ status: "EN_ATENCION" });
    expect(t2Bad.status).toBe(403);

    // Another dentist cannot move it
    const t2Other = await request(app.getHttpServer())
      .patch(`/encounters/${encounterId}/status`)
      .set("Authorization", `Bearer ${otherDentistToken}`)
      .send({ status: "EN_ATENCION" });
    expect(t2Other.status).toBe(403);

    // Assigned dentist moves to EN_ATENCION
    const t2 = await request(app.getHttpServer())
      .patch(`/encounters/${encounterId}/status`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ status: "EN_ATENCION" });
    expect(t2.status).toBe(200);
    expect(t2.body.status).toBe("EN_ATENCION");
    expect(t2.body.startedAt).not.toBeNull();

    // Dentist adds a service with custom unit price
    const addSvc = await request(app.getHttpServer())
      .post(`/encounters/${encounterId}/services`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ serviceId, quantity: 2, unitPrice: "50.00" });
    expect(addSvc.status).toBe(201);
    expect(addSvc.body.services.length).toBe(1);
    expect(addSvc.body.services[0].unitPrice).toBe("50.00");
    expect(addSvc.body.services[0].subtotal).toBe("100.00");
    expect(addSvc.body.totalAmount).toBe("100.00");

    // Dentist updates notes
    const upd = await request(app.getHttpServer())
      .patch(`/encounters/${encounterId}`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ notes: "Tratamiento completado sin complicaciones" });
    expect(upd.status).toBe(200);
    expect(upd.body.notes).toBe("Tratamiento completado sin complicaciones");

    // Dentist finalizes
    const t3 = await request(app.getHttpServer())
      .patch(`/encounters/${encounterId}/status`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ status: "FINALIZADO" });
    expect(t3.status).toBe(200);
    expect(t3.body.status).toBe("FINALIZADO");
    expect(t3.body.finishedAt).not.toBeNull();

    // No more modifications allowed
    const late = await request(app.getHttpServer())
      .patch(`/encounters/${encounterId}`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ notes: "should fail" });
    expect(late.status).toBe(400);

    // Invalid transition after finalizado
    const badT = await request(app.getHttpServer())
      .patch(`/encounters/${encounterId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "EN_ATENCION" });
    expect(badT.status).toBe(400);
  });

  it("Check-in from appointment marks it IN_PROGRESS; finalize marks it COMPLETED", async () => {
    // Create appointment first
    const startsAt = new Date();
    startsAt.setDate(startsAt.getDate() + 1);
    startsAt.setHours(10, 0, 0, 0);

    const appt = await request(app.getHttpServer())
      .post("/appointments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        patientId,
        dentistId: dentistUserId,
        branchId,
        serviceId,
        startsAt: startsAt.toISOString(),
        durationMinutes: 30,
      });
    expect(appt.status).toBe(201);
    createdAppointmentIds.push(appt.body.id);

    const enc = await request(app.getHttpServer())
      .post("/encounters")
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({
        patientId,
        dentistId: dentistUserId,
        branchId,
        appointmentId: appt.body.id,
      });
    expect(enc.status).toBe(201);
    createdEncounterIds.push(enc.body.id);

    const updatedAppt = await request(app.getHttpServer())
      .get(`/appointments/${appt.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(updatedAppt.body.status).toBe("IN_PROGRESS");

    // Cannot check-in twice
    const dup = await request(app.getHttpServer())
      .post("/encounters")
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({
        patientId,
        dentistId: dentistUserId,
        branchId,
        appointmentId: appt.body.id,
      });
    expect(dup.status).toBe(409);

    // Skip triaje and finalize
    await request(app.getHttpServer())
      .patch(`/encounters/${enc.body.id}/status`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ status: "EN_ATENCION" });
    const fin = await request(app.getHttpServer())
      .patch(`/encounters/${enc.body.id}/status`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ status: "FINALIZADO" });
    expect(fin.status).toBe(200);

    const finalAppt = await request(app.getHttpServer())
      .get(`/appointments/${appt.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(finalAppt.body.status).toBe("COMPLETED");
  });

  it("GET /encounters lists with filters", async () => {
    const res = await request(app.getHttpServer())
      .get(`/encounters?patientId=${patientId}`)
      .set("Authorization", `Bearer ${asistenteToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
  });

  it("Only ADMIN can cancel", async () => {
    const enc = await request(app.getHttpServer())
      .post("/encounters")
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ patientId, dentistId: dentistUserId, branchId });
    createdEncounterIds.push(enc.body.id);

    const dentistCancel = await request(app.getHttpServer())
      .patch(`/encounters/${enc.body.id}/status`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ status: "CANCELADO", cancelReason: "test" });
    expect(dentistCancel.status).toBe(403);

    const adminCancel = await request(app.getHttpServer())
      .patch(`/encounters/${enc.body.id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "CANCELADO", cancelReason: "Paciente se retiró" });
    expect(adminCancel.status).toBe(200);
    expect(adminCancel.body.status).toBe("CANCELADO");
    expect(adminCancel.body.cancelReason).toBe("Paciente se retiró");
  });

  it("Add service uses basePrice snapshot when unitPrice omitted", async () => {
    const enc = await request(app.getHttpServer())
      .post("/encounters")
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ patientId, dentistId: dentistUserId, branchId });
    createdEncounterIds.push(enc.body.id);
    await request(app.getHttpServer())
      .patch(`/encounters/${enc.body.id}/status`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ status: "EN_ATENCION" });

    const add = await request(app.getHttpServer())
      .post(`/encounters/${enc.body.id}/services`)
      .set("Authorization", `Bearer ${dentistToken}`)
      .send({ serviceId });
    expect(add.status).toBe(201);
    expect(add.body.services[0].unitPrice).toMatch(/^\d+\.\d{2}$/);

    // Delete service
    const rowId = add.body.services[0].id;
    const del = await request(app.getHttpServer())
      .delete(`/encounters/${enc.body.id}/services/${rowId}`)
      .set("Authorization", `Bearer ${dentistToken}`);
    expect(del.status).toBe(200);
    expect(del.body.services.length).toBe(0);
    void otherDentistUserId;
  });
});
