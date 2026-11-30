import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AuthenticatedActor,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateAssessmentDto } from './dto/assessment.dto';
import { PassportService } from './passport.service';

@ApiTags('passport')
@Controller()
@UseGuards(AuthGuard, RolesGuard)
export class PassportController {
  constructor(private readonly passportService: PassportService) {}

  @Get('equipment/catalog')
  @ApiOperation({ summary: 'List standard workshop equipment catalog items' })
  async listCatalog() {
    return this.passportService.listEquipmentCatalog();
  }

  @Get('workshops/:id/passport')
  @ApiOperation({
    summary: 'Get database-driven Growth Passport for a workshop',
  })
  async getPassport(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.passportService.getPassport(actor, id);
  }

  @Post('workshops/:id/assessments')
  @ApiOperation({
    summary: 'Record a baseline or follow-up workshop needs assessment',
  })
  async createAssessment(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateAssessmentDto,
  ) {
    return this.passportService.createAssessment(actor, id, dto);
  }

  @Get('workshops/:id/assessments')
  @ApiOperation({ summary: 'List preserved assessment history for a workshop' })
  async listAssessments(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.passportService.listAssessments(actor, id);
  }

  @Get('workshops/:id/equipment')
  @ApiOperation({
    summary: 'Get existing and required equipment for a workshop',
  })
  async getEquipment(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.passportService.getEquipment(actor, id);
  }
}
