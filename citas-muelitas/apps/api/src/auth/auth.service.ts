import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import * as argon2 from "argon2";
import * as crypto from "crypto";
import {
  normalizeDocumentNumber,
  type LoginResponse,
  type MeResponse,
} from "@muelitas/shared-types";
import { PrismaService } from "../prisma/prisma.service";
import { LoginDto } from "./dto/login.dto";
import { RefreshDto } from "./dto/refresh.dto";
import { ChangePasswordDto } from "./dto/change-password.dto";

interface AccessPayload {
  sub: string;
  clinicId: string;
  branchId: string | null;
  roleCode: string;
}

interface RefreshPayload {
  sub: string;
  sid: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService
  ) {}

  async login(
    dto: LoginDto,
    context: { userAgent?: string; ipAddress?: string }
  ): Promise<LoginResponse> {
    const documentType = await this.prisma.documentType.findUnique({
      where: { code: dto.documentTypeCode.toUpperCase() },
    });
    if (!documentType || !documentType.active) {
      throw new UnauthorizedException("Credenciales inválidas");
    }

    const documentNumber = normalizeDocumentNumber(documentType.code, dto.documentNumber);
    const user = await this.prisma.user.findFirst({
      where: {
        documentTypeId: documentType.id,
        documentNumber,
        active: true,
      },
      include: { role: true },
    });
    if (!user) throw new UnauthorizedException("Credenciales inválidas");

    const passwordOk = await argon2.verify(user.passwordHash, dto.password);
    if (!passwordOk) throw new UnauthorizedException("Credenciales inválidas");

    return this.issueTokens(
      {
        sub: user.id,
        clinicId: user.clinicId,
        branchId: user.branchId,
        roleCode: user.role.code,
      },
      context
    );
  }

  async refresh(
    dto: RefreshDto,
    context: { userAgent?: string; ipAddress?: string }
  ): Promise<LoginResponse> {
    const refreshSecret = this.config.getOrThrow<string>("JWT_REFRESH_SECRET");
    let payload: RefreshPayload;
    try {
      payload = await this.jwt.verifyAsync<RefreshPayload>(dto.refreshToken, {
        secret: refreshSecret,
      });
    } catch {
      throw new UnauthorizedException("Refresh token inválido");
    }

    const session = await this.prisma.session.findUnique({ where: { id: payload.sid } });
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new UnauthorizedException("Sesión expirada");
    }
    const providedHash = this.hashToken(dto.refreshToken);
    if (providedHash !== session.refreshTokenHash) {
      await this.prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException("Refresh token revocado");
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { role: true },
    });
    if (!user || !user.active) throw new UnauthorizedException("Usuario inactivo");

    await this.prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(
      {
        sub: user.id,
        clinicId: user.clinicId,
        branchId: user.branchId,
        roleCode: user.role.code,
      },
      context
    );
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    const refreshSecret = this.config.getOrThrow<string>("JWT_REFRESH_SECRET");
    try {
      const payload = await this.jwt.verifyAsync<RefreshPayload>(refreshToken, {
        secret: refreshSecret,
      });
      await this.prisma.session.updateMany({
        where: { id: payload.sid, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    } catch {
      // best-effort
    }
  }

  async me(userId: string): Promise<MeResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        documentType: true,
        role: true,
        clinic: true,
        branch: true,
      },
    });
    if (!user) throw new NotFoundException("Usuario no encontrado");
    return {
      id: user.id,
      documentType: { code: user.documentType.code, name: user.documentType.name },
      documentNumber: user.documentNumber,
      firstName: user.firstName,
      lastNamePaternal: user.lastNamePaternal,
      lastNameMaternal: user.lastNameMaternal,
      role: { code: user.role.code, name: user.role.name },
      clinic: { id: user.clinic.id, name: user.clinic.name },
      branch: user.branch ? { id: user.branch.id, name: user.branch.name } : null,
      mustChangePassword: user.mustChangePassword,
    };
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException("La nueva contraseña debe ser distinta");
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.active) throw new UnauthorizedException("Usuario inactivo");

    const ok = await argon2.verify(user.passwordHash, dto.currentPassword);
    if (!ok) throw new UnauthorizedException("Contraseña actual incorrecta");

    const passwordHash = await argon2.hash(dto.newPassword, { type: argon2.argon2id });
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash, mustChangePassword: false },
    });
  }

  private async issueTokens(
    access: AccessPayload,
    context: { userAgent?: string; ipAddress?: string }
  ): Promise<LoginResponse> {
    const accessSecret = this.config.getOrThrow<string>("JWT_ACCESS_SECRET");
    const refreshSecret = this.config.getOrThrow<string>("JWT_REFRESH_SECRET");
    const accessTtl = this.config.get<string>("JWT_ACCESS_TTL") ?? "15m";
    const refreshTtl = this.config.get<string>("JWT_REFRESH_TTL") ?? "7d";

    const accessToken = await this.jwt.signAsync(access, {
      secret: accessSecret,
      expiresIn: accessTtl,
    });

    const sid = crypto.randomUUID();
    const refreshToken = await this.jwt.signAsync(
      { sub: access.sub, sid } satisfies RefreshPayload,
      { secret: refreshSecret, expiresIn: refreshTtl }
    );

    const expiresAt = new Date(Date.now() + this.parseDurationMs(refreshTtl));
    await this.prisma.session.create({
      data: {
        id: sid,
        userId: access.sub,
        refreshTokenHash: this.hashToken(refreshToken),
        userAgent: context.userAgent ?? null,
        ipAddress: context.ipAddress ?? null,
        expiresAt,
      },
    });

    return { accessToken, refreshToken };
  }

  private hashToken(token: string): string {
    return crypto.createHash("sha256").update(token).digest("hex");
  }

  private parseDurationMs(ttl: string): number {
    const match = /^(\d+)([smhd])$/.exec(ttl);
    if (!match) return 7 * 24 * 60 * 60 * 1000;
    const value = Number(match[1]);
    const unit = match[2];
    const multipliers: Record<string, number> = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
    };
    return value * multipliers[unit];
  }
}
