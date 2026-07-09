export interface ServiceCategoryDto {
  id: string;
  code: string;
  name: string;
  active: boolean;
  serviceCount?: number;
}

export interface ServiceSummaryDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  category: { id: string; code: string; name: string };
  estimatedDurationMinutes: number;
  basePrice: string;
  active: boolean;
}

export interface ServiceDetailDto extends ServiceSummaryDto {
  createdAt: string;
  updatedAt: string;
}

export interface CreateServiceCategoryRequest {
  name: string;
}

export interface UpdateServiceCategoryRequest {
  name?: string;
  active?: boolean;
}

export interface CreateServiceRequest {
  name: string;
  description?: string | null;
  categoryId: string;
  estimatedDurationMinutes: number;
  basePrice: string;
}

export interface UpdateServiceRequest {
  name?: string;
  description?: string | null;
  categoryId?: string;
  estimatedDurationMinutes?: number;
  basePrice?: string;
  active?: boolean;
}

export interface ServicesListQuery {
  categoryId?: string;
  active?: boolean;
  search?: string;
}
