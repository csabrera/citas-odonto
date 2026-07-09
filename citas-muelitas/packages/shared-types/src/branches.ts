export interface BranchSummaryDto {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  active: boolean;
  userCount: number;
  createdAt: string;
}

export interface BranchDetailDto extends BranchSummaryDto {
  clinic: { id: string; name: string };
  updatedAt: string;
}

export interface CreateBranchRequest {
  name: string;
  address?: string | null;
  phone?: string | null;
}

export interface UpdateBranchRequest {
  name?: string;
  address?: string | null;
  phone?: string | null;
  active?: boolean;
}

export interface BranchesListQuery {
  active?: boolean;
  search?: string;
}
