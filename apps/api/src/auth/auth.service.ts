import {
  Injectable,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  onModuleInit(): void {
    if (
      process.env.NODE_ENV === 'production' &&
      process.env.DEMO_AUTH_ENABLED === 'true'
    ) {
      throw new Error(
        'FATAL: DEMO_AUTH_ENABLED=true is forbidden when NODE_ENV=production',
      );
    }
  }

  private assertDemoAuthEnabled(): void {
    if (
      process.env.NODE_ENV === 'production' ||
      process.env.DEMO_AUTH_ENABLED !== 'true'
    ) {
      throw new UnauthorizedException('Demo authentication is disabled');
    }
  }

  async login(dto: LoginDto) {
    this.assertDemoAuthEnabled();

    const user = await this.prisma.user.findUnique({
      where: { username: dto.username.trim().toLowerCase() },
      include: {
        roleAssignments: {
          select: {
            role: true,
            scopeType: true,
            scopeId: true,
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid username or password');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid username or password');
    }

    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 16) {
      throw new Error('JWT_SECRET must be configured (at least 16 characters)');
    }

    const sessionId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const token = jwt.sign(
      { sub: user.id, sid: sessionId },
      secret,
      { expiresIn: '8h' },
    );
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    await this.prisma.$transaction(async (tx) => {
      await tx.session.create({
        data: {
          id: sessionId,
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: 'AUTH_LOGIN',
          entityType: 'User',
          entityId: user.id,
          metadata: { username: user.username },
        },
      });
    });

    return {
      token,
      expiresAt,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        language: user.language,
        roleAssignments: user.roleAssignments,
      },
    };
  }

  async logout(token: string | undefined): Promise<void> {
    if (!token) return;
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    await this.prisma.session.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async listDemoAccounts() {
    this.assertDemoAuthEnabled();
    const users = await this.prisma.user.findMany({
      where: { isDemoSeed: true, isActive: true },
      orderBy: { username: 'asc' },
      select: {
        username: true,
        displayName: true,
        roleAssignments: {
          select: {
            role: true,
            scopeType: true,
          },
        },
      },
    });
    return users.map((u) => ({
      username: u.username,
      displayName: u.displayName,
      roles: u.roleAssignments.map((r) => `${r.role} (${r.scopeType})`),
    }));
  }
}
