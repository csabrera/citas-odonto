import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { join } from "path";
import { HealthController } from "./health/health.controller";
import { PrismaModule } from "./prisma/prisma.module";
import { AuthModule } from "./auth/auth.module";
import { CatalogsModule } from "./catalogs/catalogs.module";
import { UsersModule } from "./users/users.module";
import { PatientsModule } from "./patients/patients.module";
import { ServicesModule } from "./services/services.module";
import { DashboardModule } from "./dashboard/dashboard.module";
import { BranchesModule } from "./branches/branches.module";
import { AppointmentsModule } from "./appointments/appointments.module";
import { SpecialtiesModule } from "./specialties/specialties.module";
import { MedicalHistoryModule } from "./medical-history/medical-history.module";
import { AllergiesModule } from "./allergies/allergies.module";
import { SchedulesModule } from "./schedules/schedules.module";
import { EncountersModule } from "./encounters/encounters.module";
import { InvoicesModule } from "./invoices/invoices.module";
import { ReportsModule } from "./reports/reports.module";
import { ClinicSettingsModule } from "./clinic-settings/clinic-settings.module";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { RolesGuard } from "./common/guards/roles.guard";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [join(process.cwd(), ".env"), join(process.cwd(), "../../.env")],
    }),
    PrismaModule,
    AuthModule,
    CatalogsModule,
    UsersModule,
    PatientsModule,
    ServicesModule,
    DashboardModule,
    BranchesModule,
    AppointmentsModule,
    SpecialtiesModule,
    MedicalHistoryModule,
    AllergiesModule,
    SchedulesModule,
    EncountersModule,
    InvoicesModule,
    ReportsModule,
    ClinicSettingsModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
