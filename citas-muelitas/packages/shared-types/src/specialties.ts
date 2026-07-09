export interface SpecialtyDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  active: boolean;
}

export interface CreateSpecialtyRequest {
  code: string;
  name: string;
  description?: string | null;
}

export interface UpdateSpecialtyRequest {
  code?: string;
  name?: string;
  description?: string | null;
  active?: boolean;
}
