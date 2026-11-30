import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { IsInt, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import {
  AuthenticatedActor,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { BudgetsService } from './budgets.service';

class AdjustBudgetDto {
  @ApiProperty({ example: 100000 })
  @IsInt()
  deltaPaise!: number;

  @ApiProperty({ example: 'Approved supplemental regional allocation' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  notes!: string;
}

@ApiTags('budgets')
@Controller('budgets')
@UseGuards(AuthGuard, RolesGuard)
export class BudgetsController {
  constructor(private readonly budgetsService: BudgetsService) {}

  @Get()
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'List regional budgets within actor scope' })
  async list(@CurrentUser() actor: AuthenticatedActor) {
    return this.budgetsService.listBudgets(actor);
  }

  @Get(':id')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Get regional budget details and reservations' })
  async getById(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.budgetsService.getBudgetById(actor, id);
  }

  @Get(':id/ledger')
  @Roles(Role.REGIONAL_ADMIN, Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Get append-only financial ledger for a budget' })
  async ledger(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.budgetsService.getBudgetLedger(actor, id);
  }

  @Post(':id/adjust')
  @Roles(Role.NATIONAL_ADMIN)
  @ApiOperation({ summary: 'Adjust regional budget allocation (National Admin)' })
  async adjust(
    @CurrentUser() actor: AuthenticatedActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdjustBudgetDto,
  ) {
    return this.budgetsService.adjustBudget(
      actor,
      id,
      dto.deltaPaise,
      dto.notes,
    );
  }
}
