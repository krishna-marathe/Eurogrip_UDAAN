import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AuthenticatedActor,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import {
  CreateTicketDto,
  ReplyTicketDto,
  TransitionTicketDto,
  UpdateNotificationPrefsDto,
} from './support.dto';
import { SupportService } from './support.service';

@ApiTags('support')
@Controller()
@UseGuards(AuthGuard, RolesGuard)
export class SupportController {
  constructor(private readonly supportService: SupportService) {}

  @Get('knowledge/articles')
  @ApiOperation({ summary: 'Searchable mechanic assistance knowledge base' })
  listKnowledge(
    @Query('q') q?: string,
    @Query('category') category?: string,
  ) {
    return this.supportService.listKnowledgeArticles(q, category);
  }

  @Get('support/tickets')
  @ApiOperation({ summary: 'List scoped support tickets' })
  listTickets(@CurrentUser() actor: AuthenticatedActor) {
    return this.supportService.listTickets(actor);
  }

  @Post('support/tickets')
  @ApiOperation({ summary: 'Create a support ticket (idempotent)' })
  createTicket(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: CreateTicketDto,
  ) {
    return this.supportService.createTicket(actor, dto);
  }

  @Post('support/tickets/:id/messages')
  @ApiOperation({ summary: 'Reply to a support ticket' })
  replyTicket(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplyTicketDto,
  ) {
    return this.supportService.replyTicket(actor, id, dto);
  }

  @Post('support/tickets/:id/transition')
  @ApiOperation({ summary: 'Transition support ticket status' })
  transitionTicket(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TransitionTicketDto,
  ) {
    return this.supportService.transitionTicket(actor, id, dto);
  }

  @Get('notifications')
  @ApiOperation({ summary: 'List in-app notifications and preferences' })
  listNotifications(@CurrentUser() actor: AuthenticatedActor) {
    return this.supportService.listNotifications(actor);
  }

  @Post('notifications/:id/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  markRead(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.supportService.markRead(actor, id);
  }

  @Post('notifications/read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  markAllRead(@CurrentUser() actor: AuthenticatedActor) {
    return this.supportService.markAllRead(actor);
  }

  @Post('notifications/preferences')
  @ApiOperation({ summary: 'Update notification preferences' })
  updatePreferences(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: UpdateNotificationPrefsDto,
  ) {
    return this.supportService.updatePreferences(actor, dto);
  }
}
