import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import {
  AuthenticatedActor,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { AuthGuard } from '../common/guards/auth.guard';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';

@ApiTags('auth')
@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in with seeded local demo credentials' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto);
    const cookieName = process.env.COOKIE_NAME || 'udaan_session';
    res.cookie(cookieName, result.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      expires: result.expiresAt,
      path: '/',
    });
    return { user: result.user };
  }

  @Post('auth/logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign out and revoke session' })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const cookieName = process.env.COOKIE_NAME || 'udaan_session';
    await this.authService.logout(req.cookies?.[cookieName]);
    res.clearCookie(cookieName, { path: '/' });
    return { ok: true };
  }

  @Get('auth/demo-accounts')
  @ApiOperation({
    summary: 'List synthetic demo accounts (disabled in production)',
  })
  async demoAccounts() {
    return { accounts: await this.authService.listDemoAccounts() };
  }

  @Get('users/me')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Get authenticated actor and scoped roles' })
  me(@CurrentUser() user: AuthenticatedActor) {
    return { user };
  }
}
