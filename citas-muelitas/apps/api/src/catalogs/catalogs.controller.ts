import { Controller, Get } from "@nestjs/common";
import type { DocumentTypeDto } from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import { Public } from "../common/decorators/public.decorator";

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
}
