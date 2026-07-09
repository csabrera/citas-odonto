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
  pending: {
    usersWithPasswordChangeDue: number;
  };
  generatedAt: string;
}
