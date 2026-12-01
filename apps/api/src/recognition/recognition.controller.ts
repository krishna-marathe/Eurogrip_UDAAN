import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import {
  AuthenticatedActor,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { IssueRecognitionDto, RevokeRecognitionDto } from './recognition.dto';
import { RecognitionService } from './recognition.service';

@ApiTags('recognition')
@Controller()
export class RecognitionController {
  constructor(private readonly recognitionService: RecognitionService) {}

  @Get('public/identity/:token')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @ApiOperation({
    summary: 'Scoped public professional identity verification (no private PII)',
  })
  getPublicIdentity(@Param('token') token: string) {
    return this.recognitionService.getPublicIdentity(token);
  }

  @Get('workshops/:id/recognition')
  @UseGuards(AuthGuard, RolesGuard)
  @ApiOperation({ summary: 'Get workshop recognition levels, awards and identity cards' })
  getWorkshopRecognition(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.recognitionService.getWorkshopRecognition(actor, id);
  }

  @Post('recognition/issue')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.FIELD_REP, Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN, Role.DEALER)
  @ApiOperation({ summary: 'Evaluate eligibility and issue Udaan recognition' })
  issueRecognition(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: IssueRecognitionDto,
  ) {
    return this.recognitionService.issueRecognition(actor, dto);
  }

  @Post('recognition/:awardId/revoke')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Revoke an active recognition award with audit trail' })
  revokeAward(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('awardId', ParseUUIDPipe) awardId: string,
    @Body() dto: RevokeRecognitionDto,
  ) {
    return this.recognitionService.revokeAward(actor, awardId, dto);
  }
}
