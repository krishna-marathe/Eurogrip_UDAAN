import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role, ScopeType } from '@prisma/client';

export interface AuthenticatedActor {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  emailVerifiedAt: Date | null;
  isDemoSeed: boolean;
  isTestAccount: boolean;
  language: string;
  roleAssignments: Array<{
    role: Role;
    scopeType: ScopeType;
    scopeId: string;
  }>;
  sessionId?: string;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedActor => {
    const request = ctx.switchToHttp().getRequest();
    return request.user as AuthenticatedActor;
  },
);
