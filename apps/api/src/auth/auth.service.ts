import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthTokenType } from '@prisma/client';
import * as crypto from 'crypto';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../prisma/prisma.service';
import {
  AcceptInvitationDto,
  ChangePasswordDto,
  CloseAccountDto,
  RegisterDto,
  ResetPasswordDto,
  UpdateProfileDto,
} from './dto/auth.dto';
import { LoginDto } from './dto/login.dto';
import { EmailDeliveryService } from './email-delivery.service';
import { hashPassword, verifyPassword } from './password.util';

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailDelivery: EmailDeliveryService,
  ) {}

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

  private assertPublicRegistrationAllowed(): void {
    if (
      process.env.NODE_ENV === 'production' &&
      (!this.emailDelivery.isConfigured() ||
        process.env.PUBLIC_REGISTRATION_ENABLED !== 'true')
    ) {
      throw new ServiceUnavailableException(
        'Public account registration is currently restricted in this environment.',
      );
    }
  }

  private assertPasswordRecoveryAllowed(): void {
    if (
      process.env.NODE_ENV === 'production' &&
      !this.emailDelivery.isConfigured()
    ) {
      throw new ServiceUnavailableException(
        'Password recovery requires an authorized email delivery provider in production.',
      );
    }
  }

  getAuthStatus() {
    const emailDeliveryConfigured = this.emailDelivery.isConfigured();
    const publicRegistrationEnabled =
      process.env.NODE_ENV === 'production'
        ? emailDeliveryConfigured &&
          process.env.PUBLIC_REGISTRATION_ENABLED === 'true'
        : process.env.PUBLIC_REGISTRATION_ENABLED !== 'false';
    return { publicRegistrationEnabled, emailDeliveryConfigured };
  }

  private getJwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 16) {
      throw new Error('JWT_SECRET must be configured (at least 16 characters)');
    }
    return secret;
  }

  private async issueSession(userId: string) {
    const secret = this.getJwtSecret();
    const sessionId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const token = jwt.sign({ sub: userId, sid: sessionId }, secret, {
      expiresIn: '8h',
    });
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    await this.prisma.session.create({
      data: {
        id: sessionId,
        userId,
        tokenHash,
        expiresAt,
      },
    });

    return { token, expiresAt, sessionId };
  }

  private async assertTokenCreationRateLimit(
    userId: string,
    type: AuthTokenType,
  ): Promise<void> {
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
    const recentCount = await this.prisma.authToken.count({
      where: {
        userId,
        type,
        createdAt: { gte: fifteenMinutesAgo },
      },
    });
    if (recentCount >= 5) {
      throw new HttpException(
        'Too many verification or recovery requests; please wait before retrying.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async login(dto: LoginDto) {
    const rawIdentifier = (dto.username || dto.email || '').trim().toLowerCase();
    if (!rawIdentifier) {
      throw new BadRequestException('Email or username is required');
    }

    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ username: rawIdentifier }, { emailNormalized: rawIdentifier }],
      },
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

    if (!user || !user.isActive || user.closedAt) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await verifyPassword(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const { token, expiresAt } = await this.issueSession(user.id);
    await this.prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'AUTH_LOGIN',
        entityType: 'User',
        entityId: user.id,
        metadata: { username: user.username },
      },
    });

    return {
      token,
      expiresAt,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        email: user.emailNormalized,
        emailVerifiedAt: user.emailVerifiedAt,
        isDemoSeed: user.isDemoSeed,
        isTestAccount: user.isTestAccount,
        language: user.language,
        roleAssignments: user.roleAssignments,
      },
    };
  }

  async register(dto: RegisterDto) {
    this.assertPublicRegistrationAllowed();

    if (!dto.termsAccepted) {
      throw new BadRequestException(
        'You must acknowledge the terms and privacy notice to register.',
      );
    }
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Password and confirmation do not match.');
    }

    const emailNormalized = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ emailNormalized }, { username: emailNormalized }],
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        'An account with this email address already exists.',
      );
    }

    // DB-backed global registration spike guard across serverless instances
    const oneMinuteAgo = new Date(Date.now() - 60_000);
    const recentRegistrations = await this.prisma.auditLog.count({
      where: { action: 'AUTH_REGISTER', createdAt: { gte: oneMinuteAgo } },
    });
    if (recentRegistrations >= 30) {
      throw new HttpException(
        'Registration rate limit reached; please try again shortly.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const passwordHash = await hashPassword(dto.password);
    const rawVerifyToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto
      .createHash('sha256')
      .update(rawVerifyToken)
      .digest('hex');
    const internalUsername = `u_${crypto.randomBytes(6).toString('hex')}`;

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          username: internalUsername,
          displayName: dto.displayName.trim(),
          emailNormalized,
          passwordHash,
          language: dto.language ?? 'en',
          isActive: true,
          isDemoSeed: false,
          isTestAccount:
            process.env.NODE_ENV !== 'production' ||
            process.env.HOSTED_TEST_REGISTRATION === 'true',
          emailVerifiedAt: null,
          termsAcceptedAt: new Date(),
        },
      });

      await tx.notificationPreference.create({
        data: { userId: created.id },
      });

      await tx.authToken.create({
        data: {
          userId: created.id,
          type: AuthTokenType.EMAIL_VERIFICATION,
          tokenHash,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: created.id,
          action: 'AUTH_REGISTER',
          entityType: 'User',
          entityId: created.id,
          metadata: { isTestAccount: created.isTestAccount },
        },
      });

      return created;
    });

    const delivery = await this.emailDelivery.sendVerificationEmail(
      emailNormalized,
      rawVerifyToken,
      user.language,
    );

    const { token, expiresAt } = await this.issueSession(user.id);

    return {
      token,
      expiresAt,
      verificationRequired: true,
      emailDeliveryConfigured: delivery.configured,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        email: user.emailNormalized,
        emailVerifiedAt: user.emailVerifiedAt,
        isDemoSeed: user.isDemoSeed,
        isTestAccount: user.isTestAccount,
        language: user.language,
        roleAssignments: [],
      },
    };
  }

  async verifyEmail(rawToken: string) {
    const tokenHash = crypto
      .createHash('sha256')
      .update(rawToken.trim())
      .digest('hex');

    const record = await this.prisma.authToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, closedAt: true, isActive: true } } },
    });

    if (
      !record ||
      record.type !== AuthTokenType.EMAIL_VERIFICATION ||
      record.usedAt !== null ||
      record.expiresAt < new Date() ||
      !record.user.isActive ||
      record.user.closedAt
    ) {
      throw new BadRequestException('Invalid or expired verification token.');
    }

    await this.prisma.$transaction(async (tx) => {
      const consumed = await tx.authToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (consumed.count !== 1) {
        throw new BadRequestException('Verification token has already been used.');
      }

      await tx.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: new Date() },
      });

      await tx.auditLog.create({
        data: {
          actorId: record.userId,
          action: 'AUTH_EMAIL_VERIFIED',
          entityType: 'User',
          entityId: record.userId,
        },
      });
    });

    return { verified: true };
  }

  async resendVerification(email: string) {
    this.assertPublicRegistrationAllowed();
    const emailNormalized = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { emailNormalized },
      select: {
        id: true,
        language: true,
        isActive: true,
        closedAt: true,
        emailVerifiedAt: true,
      },
    });

    if (!user || !user.isActive || user.closedAt || user.emailVerifiedAt) {
      return {
        ok: true,
        emailDeliveryConfigured: this.emailDelivery.isConfigured(),
      };
    }

    await this.assertTokenCreationRateLimit(
      user.id,
      AuthTokenType.EMAIL_VERIFICATION,
    );

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    await this.prisma.authToken.create({
      data: {
        userId: user.id,
        type: AuthTokenType.EMAIL_VERIFICATION,
        tokenHash,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    const delivery = await this.emailDelivery.sendVerificationEmail(
      emailNormalized,
      rawToken,
      user.language,
    );

    return { ok: true, emailDeliveryConfigured: delivery.configured };
  }

  async forgotPassword(email: string) {
    this.assertPasswordRecoveryAllowed();
    const emailNormalized = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { emailNormalized },
      select: { id: true, language: true, isActive: true, closedAt: true },
    });

    // Anti-enumeration: always return generic success even if user does not exist
    if (!user || !user.isActive || user.closedAt) {
      return {
        ok: true,
        emailDeliveryConfigured: this.emailDelivery.isConfigured(),
      };
    }

    await this.assertTokenCreationRateLimit(
      user.id,
      AuthTokenType.PASSWORD_RESET,
    );

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    await this.prisma.$transaction(async (tx) => {
      await tx.authToken.create({
        data: {
          userId: user.id,
          type: AuthTokenType.PASSWORD_RESET,
          tokenHash,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: 'AUTH_PASSWORD_RESET_REQUESTED',
          entityType: 'User',
          entityId: user.id,
        },
      });
    });

    const delivery = await this.emailDelivery.sendPasswordResetEmail(
      emailNormalized,
      rawToken,
      user.language,
    );

    return { ok: true, emailDeliveryConfigured: delivery.configured };
  }

  async resetPassword(dto: ResetPasswordDto) {
    this.assertPasswordRecoveryAllowed();
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('New password and confirmation do not match.');
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(dto.token.trim())
      .digest('hex');

    const record = await this.prisma.authToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, isActive: true, closedAt: true } } },
    });

    if (
      !record ||
      record.type !== AuthTokenType.PASSWORD_RESET ||
      record.usedAt !== null ||
      record.expiresAt < new Date() ||
      !record.user.isActive ||
      record.user.closedAt
    ) {
      throw new BadRequestException('Invalid or expired password reset token.');
    }

    const passwordHash = await hashPassword(dto.newPassword);

    await this.prisma.$transaction(async (tx) => {
      const consumed = await tx.authToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (consumed.count !== 1) {
        throw new BadRequestException('Password reset token has already been used.');
      }

      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      });

      // Revoke all existing sessions on password reset
      await tx.session.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await tx.auditLog.create({
        data: {
          actorId: record.userId,
          action: 'AUTH_PASSWORD_RESET_COMPLETED',
          entityType: 'User',
          entityId: record.userId,
        },
      });
    });

    return { reset: true };
  }

  async changePassword(
    userId: string,
    currentSessionId: string | undefined,
    dto: ChangePasswordDto,
  ) {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('New password and confirmation do not match.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true, isActive: true, closedAt: true },
    });
    if (!user || !user.isActive || user.closedAt) {
      throw new UnauthorizedException('Account not active');
    }

    const valid = await verifyPassword(dto.currentPassword, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    const passwordHash = await hashPassword(dto.newPassword);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash },
      });

      await tx.session.updateMany({
        where: {
          userId,
          revokedAt: null,
          ...(currentSessionId ? { id: { not: currentSessionId } } : {}),
        },
        data: { revokedAt: new Date() },
      });

      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'AUTH_PASSWORD_CHANGED',
          entityType: 'User',
          entityId: userId,
        },
      });
    });

    return { ok: true };
  }

  async getAccountDetails(userId: string) {
    const [user, prefs] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: {
          id: true,
          username: true,
          displayName: true,
          emailNormalized: true,
          emailVerifiedAt: true,
          language: true,
          isDemoSeed: true,
          isTestAccount: true,
          termsAcceptedAt: true,
          createdAt: true,
          roleAssignments: {
            select: { role: true, scopeType: true, scopeId: true },
          },
        },
      }),
      this.prisma.notificationPreference.findUnique({ where: { userId } }),
    ]);

    return {
      profile: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        email: user.emailNormalized,
        emailVerifiedAt: user.emailVerifiedAt,
        language: user.language,
        isDemoSeed: user.isDemoSeed,
        isTestAccount: user.isTestAccount,
        termsAcceptedAt: user.termsAcceptedAt,
        createdAt: user.createdAt,
        roleAssignments: user.roleAssignments,
      },
      notificationPreferences: prefs ?? {
        inAppEnabled: true,
        learningUpdates: true,
        equipmentUpdates: true,
        supportUpdates: true,
      },
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    await this.prisma.$transaction(async (tx) => {
      if (dto.displayName || dto.language) {
        await tx.user.update({
          where: { id: userId },
          data: {
            ...(dto.displayName ? { displayName: dto.displayName.trim() } : {}),
            ...(dto.language ? { language: dto.language } : {}),
          },
        });
      }

      if (dto.notificationPreferences) {
        await tx.notificationPreference.upsert({
          where: { userId },
          update: dto.notificationPreferences,
          create: {
            userId,
            ...dto.notificationPreferences,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'AUTH_PROFILE_UPDATED',
          entityType: 'User',
          entityId: userId,
        },
      });
    });

    return this.getAccountDetails(userId);
  }

  async listActiveSessions(userId: string, currentSessionId?: string) {
    const sessions = await this.prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        createdAt: true,
        expiresAt: true,
      },
    });

    return {
      sessions: sessions.map((s) => ({
        ...s,
        isCurrent: s.id === currentSessionId,
      })),
    };
  }

  async revokeSession(userId: string, sessionId: string) {
    const res = await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (res.count === 0) {
      throw new NotFoundException('Active session not found');
    }
    return { revoked: true };
  }

  async acceptInvitation(dto: AcceptInvitationDto) {
    if (!dto.termsAccepted) {
      throw new BadRequestException(
        'You must acknowledge the terms and privacy notice.',
      );
    }
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Password and confirmation do not match.');
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(dto.token.trim())
      .digest('hex');

    const record = await this.prisma.authToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, closedAt: true } } },
    });

    if (
      !record ||
      record.type !== AuthTokenType.ACCOUNT_INVITATION ||
      record.usedAt !== null ||
      record.expiresAt < new Date() ||
      record.user.closedAt
    ) {
      throw new BadRequestException('Invalid or expired invitation token.');
    }

    const invitation = await this.prisma.accountInvitation.findFirst({
      where: { userId: record.userId, acceptedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!invitation) {
      throw new BadRequestException('No pending invitation found.');
    }

    const passwordHash = await hashPassword(dto.password);

    const user = await this.prisma.$transaction(async (tx) => {
      const consumed = await tx.authToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (consumed.count !== 1) {
        throw new BadRequestException('Invitation token has already been used.');
      }

      const updatedUser = await tx.user.update({
        where: { id: record.userId },
        data: {
          passwordHash,
          isActive: true,
          emailVerifiedAt: new Date(),
          termsAcceptedAt: new Date(),
        },
        include: {
          roleAssignments: {
            select: { role: true, scopeType: true, scopeId: true },
          },
        },
      });

      await tx.roleAssignment.upsert({
        where: {
          userId_role_scopeType_scopeId: {
            userId: record.userId,
            role: invitation.role,
            scopeType: invitation.scopeType,
            scopeId: invitation.scopeId,
          },
        },
        update: {},
        create: {
          userId: record.userId,
          role: invitation.role,
          scopeType: invitation.scopeType,
          scopeId: invitation.scopeId,
        },
      });

      await tx.accountInvitation.update({
        where: { id: invitation.id },
        data: { acceptedAt: new Date() },
      });

      await tx.auditLog.create({
        data: {
          actorId: record.userId,
          action: 'AUTH_INVITATION_ACCEPTED',
          entityType: 'AccountInvitation',
          entityId: invitation.id,
          metadata: { role: invitation.role, scopeType: invitation.scopeType },
        },
      });

      return tx.user.findUniqueOrThrow({
        where: { id: updatedUser.id },
        include: {
          roleAssignments: {
            select: { role: true, scopeType: true, scopeId: true },
          },
        },
      });
    });

    const { token, expiresAt } = await this.issueSession(user.id);
    return {
      token,
      expiresAt,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        email: user.emailNormalized,
        emailVerifiedAt: user.emailVerifiedAt,
        isDemoSeed: user.isDemoSeed,
        isTestAccount: user.isTestAccount,
        language: user.language,
        roleAssignments: user.roleAssignments,
      },
    };
  }

  async closeAccount(userId: string, dto: CloseAccountDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true, isActive: true, closedAt: true },
    });
    if (!user || !user.isActive || user.closedAt) {
      throw new UnauthorizedException('Account not active');
    }

    const valid = await verifyPassword(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Password verification failed.');
    }

    // Soft closure preserves all financial records, audit logs, and business transactions
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          isActive: false,
          closedAt: new Date(),
        },
      });
      await tx.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'AUTH_ACCOUNT_CLOSED',
          entityType: 'User',
          entityId: userId,
        },
      });
    });

    return { closed: true };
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
        language: true,
        roleAssignments: {
          select: { role: true, scopeType: true, scopeId: true },
        },
      },
    });
    return users.map((u) => ({
      username: u.username,
      displayName: u.displayName,
      language: u.language,
      roles: u.roleAssignments.map((r) => r.role),
    }));
  }
}
