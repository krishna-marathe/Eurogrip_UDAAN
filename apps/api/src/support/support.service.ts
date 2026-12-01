import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role, SupportTicketPriority, SupportTicketStatus } from '@prisma/client';
import { AuthenticatedActor } from '../common/decorators/current-user.decorator';
import { ScopeService } from '../common/guards/scope.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateTicketDto,
  ReplyTicketDto,
  TransitionTicketDto,
  UpdateNotificationPrefsDto,
} from './support.dto';

const ALLOWED_TRANSITIONS: Record<SupportTicketStatus, SupportTicketStatus[]> = {
  [SupportTicketStatus.OPEN]: [
    SupportTicketStatus.IN_PROGRESS,
    SupportTicketStatus.RESOLVED,
    SupportTicketStatus.CLOSED,
  ],
  [SupportTicketStatus.IN_PROGRESS]: [
    SupportTicketStatus.RESOLVED,
    SupportTicketStatus.CLOSED,
  ],
  [SupportTicketStatus.RESOLVED]: [
    SupportTicketStatus.CLOSED,
    SupportTicketStatus.OPEN,
  ],
  [SupportTicketStatus.CLOSED]: [SupportTicketStatus.OPEN],
};

@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
  ) {}

  async listKnowledgeArticles(q?: string, category?: string) {
    const query = q?.trim();
    const articles = await this.prisma.knowledgeArticle.findMany({
      where: {
        ...(category ? { category } : {}),
        ...(query
          ? {
              OR: [
                { title: { contains: query, mode: 'insensitive' } },
                { titleHi: { contains: query, mode: 'insensitive' } },
                { titleMr: { contains: query, mode: 'insensitive' } },
                { body: { contains: query, mode: 'insensitive' } },
                { category: { contains: query, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ sourceType: 'asc' }, { category: 'asc' }],
    });
    return { articles };
  }

  async createTicket(actor: AuthenticatedActor, dto: CreateTicketDto) {
    await this.scopeService.assertWorkshopAccess(actor, dto.workshopId);

    if (dto.clientOperationId) {
      const existing = await this.prisma.supportTicket.findUnique({
        where: { clientOperationId: dto.clientOperationId },
        include: { messages: true },
      });
      if (existing) return { ticket: existing, deduplicated: true };
    }

    const workshop = await this.prisma.workshop.findUniqueOrThrow({
      where: { id: dto.workshopId },
      select: { regionId: true, name: true },
    });

    const ticketNumber = `TKT-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    const ticket = await this.prisma.supportTicket.create({
      data: {
        ticketNumber,
        workshopId: dto.workshopId,
        regionId: workshop.regionId,
        createdById: actor.id,
        clientOperationId: dto.clientOperationId ?? null,
        subject: dto.subject.trim(),
        category: dto.category.trim(),
        description: dto.description.trim(),
        priority: dto.priority ?? SupportTicketPriority.NORMAL,
        assignedRole: dto.assignedRole ?? Role.REGIONAL_ADMIN,
        status: SupportTicketStatus.OPEN,
        messages: {
          create: {
            senderId: actor.id,
            body: dto.description.trim(),
          },
        },
      },
      include: { messages: true },
    });

    return { ticket, deduplicated: false };
  }

  async listTickets(actor: AuthenticatedActor) {
    const isNational = actor.roleAssignments.some(
      (r) => r.role === Role.NATIONAL_ADMIN,
    );
    const regionIds = actor.roleAssignments
      .filter((r) => r.scopeType === 'REGION')
      .map((r) => r.scopeId);
    const workshopIds = actor.roleAssignments
      .filter((r) => r.scopeType === 'WORKSHOP')
      .map((r) => r.scopeId);
    const clusterIds = actor.roleAssignments
      .filter((r) => r.scopeType === 'CLUSTER')
      .map((r) => r.scopeId);

    const tickets = await this.prisma.supportTicket.findMany({
      where: isNational
        ? {}
        : regionIds.length > 0
          ? { regionId: { in: regionIds } }
          : clusterIds.length > 0
            ? { workshop: { clusterId: { in: clusterIds } } }
            : workshopIds.length > 0
              ? { workshopId: { in: workshopIds } }
              : { createdById: actor.id },
      include: {
        workshop: { select: { name: true, influenceId: true } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
    });

    return { tickets };
  }

  async replyTicket(
    actor: AuthenticatedActor,
    ticketId: string,
    dto: ReplyTicketDto,
  ) {
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
    });
    if (!ticket) throw new NotFoundException('Support ticket not found');
    await this.scopeService.assertWorkshopAccess(actor, ticket.workshopId);

    const message = await this.prisma.supportTicketMessage.create({
      data: {
        ticketId,
        senderId: actor.id,
        body: dto.body.trim(),
      },
    });

    if (ticket.status === SupportTicketStatus.OPEN && actor.id !== ticket.createdById) {
      await this.prisma.supportTicket.update({
        where: { id: ticketId },
        data: { status: SupportTicketStatus.IN_PROGRESS },
      });
    }

    if (actor.id !== ticket.createdById) {
      await this.createNotificationForUser(ticket.createdById, {
        eventType: 'SUPPORT_TICKET_RESPONSE',
        dedupeKey: `tkt-msg-${message.id}`,
        title: `Support Reply: ${ticket.ticketNumber}`,
        body: dto.body.trim().slice(0, 140),
        linkPath: '/m/support',
      });
    }

    return { message };
  }

  async transitionTicket(
    actor: AuthenticatedActor,
    ticketId: string,
    dto: TransitionTicketDto,
  ) {
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
    });
    if (!ticket) throw new NotFoundException('Support ticket not found');
    await this.scopeService.assertWorkshopAccess(actor, ticket.workshopId);

    if (!ALLOWED_TRANSITIONS[ticket.status].includes(dto.status)) {
      throw new BadRequestException(
        `Invalid ticket transition from ${ticket.status} to ${dto.status}`,
      );
    }

    const updated = await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: {
        status: dto.status,
        resolutionSummary: dto.resolutionSummary?.trim() ?? ticket.resolutionSummary,
      },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });

    if (actor.id !== ticket.createdById) {
      await this.createNotificationForUser(ticket.createdById, {
        eventType: 'SUPPORT_TICKET_RESPONSE',
        dedupeKey: `tkt-status-${ticketId}-${dto.status}-${updated.updatedAt.getTime()}`,
        title: `Ticket ${ticket.ticketNumber}: ${dto.status}`,
        body: dto.resolutionSummary?.trim() || `Your support ticket status is now ${dto.status}.`,
        linkPath: '/m/support',
      });
    }

    return { ticket: updated };
  }

  async listNotifications(actor: AuthenticatedActor) {
    const [notifications, unreadCount, prefs] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId: actor.id },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
      this.prisma.notification.count({
        where: { userId: actor.id, isRead: false },
      }),
      this.prisma.notificationPreference.findUnique({
        where: { userId: actor.id },
      }),
    ]);

    return {
      notifications,
      unreadCount,
      preferences: prefs ?? {
        inAppEnabled: true,
        learningUpdates: true,
        equipmentUpdates: true,
        supportUpdates: true,
      },
    };
  }

  async markRead(actor: AuthenticatedActor, notificationId: string) {
    const existing = await this.prisma.notification.findUnique({
      where: { id: notificationId },
    });
    if (!existing || existing.userId !== actor.id) {
      throw new NotFoundException('Notification not found');
    }
    const updated = await this.prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });
    return { notification: updated };
  }

  async markAllRead(actor: AuthenticatedActor) {
    await this.prisma.notification.updateMany({
      where: { userId: actor.id, isRead: false },
      data: { isRead: true },
    });
    return { success: true };
  }

  async updatePreferences(
    actor: AuthenticatedActor,
    dto: UpdateNotificationPrefsDto,
  ) {
    const prefs = await this.prisma.notificationPreference.upsert({
      where: { userId: actor.id },
      update: dto,
      create: {
        userId: actor.id,
        inAppEnabled: dto.inAppEnabled ?? true,
        learningUpdates: dto.learningUpdates ?? true,
        equipmentUpdates: dto.equipmentUpdates ?? true,
        supportUpdates: dto.supportUpdates ?? true,
      },
    });
    return { preferences: prefs };
  }

  private async createNotificationForUser(
    userId: string,
    payload: {
      eventType: string;
      dedupeKey: string;
      title: string;
      body: string;
      linkPath?: string;
    },
  ) {
    const prefs = await this.prisma.notificationPreference.findUnique({
      where: { userId },
    });
    if (prefs && !prefs.inAppEnabled) return null;
    if (
      prefs &&
      payload.eventType.startsWith('SUPPORT_') &&
      !prefs.supportUpdates
    ) {
      return null;
    }

    return this.prisma.notification.upsert({
      where: { dedupeKey: payload.dedupeKey },
      update: {},
      create: {
        userId,
        eventType: payload.eventType,
        dedupeKey: payload.dedupeKey,
        title: payload.title,
        body: payload.body,
        linkPath: payload.linkPath ?? null,
      },
    });
  }
}
