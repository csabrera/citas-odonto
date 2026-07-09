import { Injectable } from "@nestjs/common";
import type { DashboardKpisDto } from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async kpis(clinicId: string): Promise<DashboardKpisDto> {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(todayStart);
    todayEnd.setDate(todayEnd.getDate() + 1);
    const in7DaysEnd = new Date(todayStart);
    in7DaysEnd.setDate(in7DaysEnd.getDate() + 7);
    const todayMonth = now.getMonth() + 1;
    const todayDay = now.getDate();

    const [
      patientTotal,
      patientActive,
      patientsNewThisMonth,
      staffActive,
      staffByRole,
      servicesActive,
      servicesByCategory,
      pendingPwd,
      birthdayPatients,
      appointmentsTodayByStatus,
      upcomingAppointments,
    ] = await Promise.all([
      this.prisma.patient.count({ where: { clinicId } }),
      this.prisma.patient.count({ where: { clinicId, active: true } }),
      this.prisma.patient.count({ where: { clinicId, createdAt: { gte: monthStart } } }),
      this.prisma.user.count({ where: { clinicId, active: true } }),
      this.prisma.user.groupBy({
        by: ["roleId"],
        where: { clinicId, active: true },
        _count: { _all: true },
      }),
      this.prisma.service.count({ where: { clinicId, active: true } }),
      this.prisma.service.groupBy({
        by: ["categoryId"],
        where: { clinicId, active: true },
        _count: { _all: true },
      }),
      this.prisma.user.count({
        where: { clinicId, active: true, mustChangePassword: true },
      }),
      this.prisma.$queryRawUnsafe<
        Array<{
          id: string;
          firstName: string;
          lastNamePaternal: string;
          lastNameMaternal: string | null;
          phone: string | null;
          birthDate: Date | null;
        }>
      >(
        `SELECT "id", "firstName", "lastNamePaternal", "lastNameMaternal", "phone", "birthDate"
         FROM "patients"
         WHERE "clinicId" = $1
           AND "active" = true
           AND "birthDate" IS NOT NULL
           AND EXTRACT(MONTH FROM "birthDate") = $2
           AND EXTRACT(DAY FROM "birthDate") = $3
         ORDER BY "lastNamePaternal" ASC, "firstName" ASC
         LIMIT 20`,
        clinicId,
        todayMonth,
        todayDay
      ),
      this.prisma.appointment.groupBy({
        by: ["status"],
        where: { clinicId, startsAt: { gte: todayStart, lt: todayEnd } },
        _count: { _all: true },
      }),
      this.prisma.appointment.count({
        where: {
          clinicId,
          status: { in: ["SCHEDULED", "CONFIRMED"] },
          startsAt: { gte: todayStart, lt: in7DaysEnd },
        },
      }),
    ]);

    const roles = staffByRole.length
      ? await this.prisma.role.findMany({
          where: { id: { in: staffByRole.map((r) => r.roleId) } },
        })
      : [];
    const rolesMap = new Map(roles.map((r) => [r.id, r]));

    const categories = servicesByCategory.length
      ? await this.prisma.serviceCategory.findMany({
          where: { id: { in: servicesByCategory.map((c) => c.categoryId) } },
        })
      : [];
    const categoriesMap = new Map(categories.map((c) => [c.id, c]));

    return {
      patients: {
        total: patientTotal,
        active: patientActive,
        newThisMonth: patientsNewThisMonth,
        birthdaysTodayCount: birthdayPatients.length,
        birthdaysToday: birthdayPatients.map((p) => ({
          id: p.id,
          firstName: p.firstName,
          lastNamePaternal: p.lastNamePaternal,
          lastNameMaternal: p.lastNameMaternal,
          phone: p.phone,
          age: p.birthDate ? computeAge(p.birthDate, now) : null,
        })),
      },
      staff: {
        totalActive: staffActive,
        byRole: staffByRole
          .map((r) => {
            const role = rolesMap.get(r.roleId);
            return role
              ? { code: role.code, name: role.name, count: r._count._all }
              : null;
          })
          .filter((v): v is { code: string; name: string; count: number } => v !== null)
          .sort((a, b) => b.count - a.count),
      },
      services: {
        totalActive: servicesActive,
        byCategory: servicesByCategory
          .map((c) => {
            const cat = categoriesMap.get(c.categoryId);
            return cat
              ? { id: cat.id, code: cat.code, name: cat.name, count: c._count._all }
              : null;
          })
          .filter(
            (v): v is { id: string; code: string; name: string; count: number } => v !== null
          )
          .sort((a, b) => b.count - a.count),
      },
      appointments: {
        todayTotal: appointmentsTodayByStatus.reduce((sum, row) => sum + row._count._all, 0),
        todayByStatus: Object.fromEntries(
          appointmentsTodayByStatus.map((row) => [row.status, row._count._all])
        ),
        upcomingIn7Days: upcomingAppointments,
      },
      pending: {
        usersWithPasswordChangeDue: pendingPwd,
      },
      generatedAt: now.toISOString(),
    };
  }
}

function computeAge(birthDate: Date, at: Date): number {
  const years = at.getFullYear() - birthDate.getFullYear();
  const monthDiff = at.getMonth() - birthDate.getMonth();
  const dayDiff = at.getDate() - birthDate.getDate();
  if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) return years - 1;
  return years;
}
