export interface RoleBreakdownItem {
  code: string;
  name: string;
  count: number;
}

export interface CategoryBreakdownItem {
  id: string;
  code: string;
  name: string;
  count: number;
}

export interface BirthdayPatientDto {
  id: string;
  firstName: string;
  lastNamePaternal: string;
  lastNameMaternal: string | null;
  phone: string | null;
  age: number | null;
}

export interface AppointmentsSummary {
  todayTotal: number;
  todayByStatus: Record<string, number>;
  upcomingIn7Days: number;
}

export interface DashboardKpisDto {
  patients: {
    total: number;
    active: number;
    newThisMonth: number;
    birthdaysTodayCount: number;
    birthdaysToday: BirthdayPatientDto[];
  };
  staff: {
    totalActive: number;
    byRole: RoleBreakdownItem[];
  };
  services: {
    totalActive: number;
    byCategory: CategoryBreakdownItem[];
  };
  appointments: AppointmentsSummary;
  pending: {
    usersWithPasswordChangeDue: number;
  };
  generatedAt: string;
}
