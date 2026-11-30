import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedActor } from '../decorators/current-user.decorator';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const cookieName = process.env.COOKIE_NAME || 'udaan_session';
    const token: string | undefined = request.cookies?.[cookieName];

    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new UnauthorizedException('Server session configuration missing');
    }

    let payload: { sub?: string; sid?: string };
    try {
      payload = jwt.verify(token, secret) as { sub?: string; sid?: string };
    } catch {
      throw new UnauthorizedException('Invalid or expired session');
    }

    if (!payload.sub || !payload.sid) {
      throw new UnauthorizedException('Invalid session payload');
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const session = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            roleAssignments: {
              select: {
                role: true,
                scopeType: true,
                scopeId: true,
              },
            },
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt < new Date() ||
      !session.user.isActive
    ) {
      throw new UnauthorizedException('Session expired or revoked');
    }

    const actor: AuthenticatedActor = {
      id: session.user.id,
      username: session.user.username,
      displayName: session.user.displayName,
      language: session.user.language,
      roleAssignments: session.user.roleAssignments,
    };

    request.user = actor;
    return true;
  }
}
