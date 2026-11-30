import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role, ScopeType } from '@prisma/client';

export interface AuthenticatedActor {
  id: string;
  username: string;
  displayName: string;
  language: string;
  roleAssignments: Array<{
    role: Role;
    scopeType: ScopeType;
    scopeId: string;
  }>;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedActor => {
    const request = ctx.switchToHttp().getRequest();
    return request.user as AuthenticatedActor;
  },
);
