export interface LoginRequest {
  documentTypeCode: string;
  documentNumber: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface MeResponse {
  id: string;
  documentType: { code: string; name: string };
  documentNumber: string;
  firstName: string;
  lastName: string;
  role: { code: string; name: string };
  clinic: { id: string; name: string };
  branch: { id: string; name: string } | null;
}
