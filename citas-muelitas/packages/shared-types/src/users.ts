export interface RoleDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
}

export interface BranchDto {
  id: string;
  name: string;
  address: string | null;
  active: boolean;
}

export interface UserSpecialtyDto {
  id: string;
  code: string;
  name: string;
}

export interface UserSummaryDto {
  id: string;
  firstName: string;
  lastNamePaternal: string;
  lastNameMaternal: string | null;
  documentType: { code: string; name: string };
  documentNumber: string;
  email: string | null;
  role: { code: string; name: string };
  branch: { id: string; name: string } | null;
  specialties: UserSpecialtyDto[];
  active: boolean;
  mustChangePassword: boolean;
  createdAt: string;
}

export interface UserDetailDto extends UserSummaryDto {
  clinic: { id: string; name: string };
}

export interface CreateUserRequest {
  documentTypeCode: string;
  documentNumber: string;
  firstName: string;
  lastNamePaternal: string;
  lastNameMaternal?: string | null;
  email?: string | null;
  roleCode: string;
  branchId?: string | null;
  specialtyIds?: string[];
}

export interface UpdateUserRequest {
  firstName?: string;
  lastNamePaternal?: string;
  lastNameMaternal?: string | null;
  email?: string | null;
  roleCode?: string;
  branchId?: string | null;
  specialtyIds?: string[];
  active?: boolean;
}

export interface ResetPasswordRequest {
  newPassword?: string;
}

export interface UsersListQuery {
  roleCode?: string;
  branchId?: string;
  specialtyId?: string;
  active?: boolean;
  search?: string;
}
