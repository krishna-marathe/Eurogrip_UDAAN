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
import { Role } from '@prisma/client';
import {
  AuthenticatedActor,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import {
  RecordPracticalAssessmentDto,
  SubmitQuizDto,
  UpdateLearningProgressDto,
} from './learning.dto';
import { LearningService } from './learning.service';

@ApiTags('learning')
@Controller('learning')
@UseGuards(AuthGuard, RolesGuard)
export class LearningController {
  constructor(private readonly learningService: LearningService) {}

  @Get('modules')
  @ApiOperation({ summary: 'List active learning modules, lessons, questions and progress' })
  listModules(
    @CurrentUser() actor: AuthenticatedActor,
    @Query('workshopId') workshopId?: string,
  ) {
    return this.learningService.listModules(actor, workshopId);
  }

  @Post('modules/:id/progress')
  @ApiOperation({ summary: 'Persist lesson completion progress' })
  updateProgress(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLearningProgressDto,
  ) {
    return this.learningService.updateProgress(actor, id, dto);
  }

  @Post('modules/:id/quiz')
  @ApiOperation({ summary: 'Submit quiz answers for server-side grading' })
  submitQuiz(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitQuizDto,
  ) {
    return this.learningService.submitQuiz(actor, id, dto);
  }

  @Get('practical-assessments')
  @ApiOperation({ summary: 'List practical competency assessments in scope' })
  listPractical(
    @CurrentUser() actor: AuthenticatedActor,
    @Query('workshopId') workshopId?: string,
  ) {
    return this.learningService.listPracticalAssessments(actor, workshopId);
  }

  @Post('practical-assessments')
  @Roles(Role.FIELD_REP, Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Record authorized practical competency assessment' })
  recordPractical(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: RecordPracticalAssessmentDto,
  ) {
    return this.learningService.recordPracticalAssessment(actor, dto);
  }
}
