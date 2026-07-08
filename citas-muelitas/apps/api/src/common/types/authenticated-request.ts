import type { Request } from "express";

export interface AuthenticatedUser {
  sub: string;
  clinicId: string;
  branchId: string | null;
  roleCode: string;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}
