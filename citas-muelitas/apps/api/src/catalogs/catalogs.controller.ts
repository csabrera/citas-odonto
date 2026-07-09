import { Controller, Get } from "@nestjs/common";
import type { BranchDto, DocumentTypeDto, RoleDto } from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import { Public } from "../common/decorators/public.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../common/types/authenticated-request";

@Controller("catalogs")
export class CatalogsController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get("document-types")
  async listDocumentTypes(): Promise<DocumentTypeDto[]> {
    const types = await this.prisma.documentType.findMany({
      where: { active: true },
      orderBy: { code: "asc" },
    });
    return types.map((t) => ({ id: t.id, code: t.code, name: t.name }));
  }

  @Roles("ADMIN")
  @Get("roles")
  async listRoles(): Promise<RoleDto[]> {
    const roles = await this.prisma.role.findMany({ orderBy: { code: "asc" } });
    return roles.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      description: r.description,
    }));
  }

  @Get("branches")
  async listBranches(@CurrentUser() user: AuthenticatedUser): Promise<BranchDto[]> {
    const branches = await this.prisma.branch.findMany({
      where: { clinicId: user.clinicId },
      orderBy: [{ active: "desc" }, { name: "asc" }],
    });
    return branches.map((b) => ({
      id: b.id,
      name: b.name,
      address: b.address,
      active: b.active,
    }));
  }
}
