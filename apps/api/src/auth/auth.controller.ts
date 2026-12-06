import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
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
import {
  AcceptInvitationDto,
  ChangePasswordDto,
  CloseAccountDto,
  EmailOnlyDto,
  RegisterDto,
  ResetPasswordDto,
  UpdateProfileDto,
  VerifyEmailDto,
} from './dto/auth.dto';
import { LoginDto } from './dto/login.dto';
import { RateLimitService } from './rate-limit.service';

@ApiTags('auth')
@Controller()
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly rateLimit: RateLimitService,
  ) {}

  private setSessionCookie(res: Response, token: string, expiresAt: Date) {
    const cookieName = process.env.COOKIE_NAME || 'udaan_session';
    res.cookie(cookieName, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      expires: expiresAt,
      path: '/',
    });
  }

  @Get('auth/status')
  @ApiOperation({ summary: 'Get public registration and email delivery status' })
  status() {
    return this.authService.getAuthStatus();
  }

  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in with email or username and password' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.rateLimit.consume('login', req.ip || 'unknown', 60);
    const result = await this.authService.login(dto);
    this.setSessionCookie(res, result.token, result.expiresAt);
    return { user: result.user };
  }

  @Post('auth/register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new unprivileged user account' })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.rateLimit.consume('register', req.ip || 'unknown', 15);
    const result = await this.authService.register(dto);
    this.setSessionCookie(res, result.token, result.expiresAt);
    return {
      user: result.user,
      verificationRequired: result.verificationRequired,
      emailDeliveryConfigured: result.emailDeliveryConfigured,
    };
  }

  @Post('auth/verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify account email with single-use token' })
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto.token);
  }

  @Post('auth/resend-verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request a fresh email verification token' })
  async resendVerification(@Body() dto: EmailOnlyDto, @Req() req: Request) {
    await this.rateLimit.consume('resend-verify', req.ip || 'unknown', 10);
    return this.authService.resendVerification(dto.email);
  }

  @Post('auth/forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request a password reset token (anti-enumeration)' })
  async forgotPassword(@Body() dto: EmailOnlyDto, @Req() req: Request) {
    await this.rateLimit.consume('forgot', req.ip || 'unknown', 10);
    return this.authService.forgotPassword(dto.email);
  }

  @Post('auth/reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password using single-use recovery token' })
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    await this.rateLimit.consume('reset', req.ip || 'unknown', 15);
    return this.authService.resetPassword(dto);
  }

  @Post('auth/accept-invitation')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept admin invitation and set personal password' })
  async acceptInvitation(
    @Body() dto: AcceptInvitationDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.rateLimit.consume('accept-invite', req.ip || 'unknown', 15);
    const result = await this.authService.acceptInvitation(dto);
    this.setSessionCookie(res, result.token, result.expiresAt);
    return { user: result.user };
  }

  @Post('auth/change-password')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change password for authenticated user' })
  async changePassword(
    @CurrentUser() user: AuthenticatedActor,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(user.id, user.sessionId, dto);
  }

  @Get('auth/sessions')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'List active sessions for current user' })
  async sessions(@CurrentUser() user: AuthenticatedActor) {
    return this.authService.listActiveSessions(user.id, user.sessionId);
  }

  @Delete('auth/sessions/:id')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Revoke an active session owned by current user' })
  async revokeSession(
    @CurrentUser() user: AuthenticatedActor,
    @Param('id') id: string,
  ) {
    return this.authService.revokeSession(user.id, id);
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

  @Get('users/me/account')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Get account profile and notification preferences' })
  account(@CurrentUser() user: AuthenticatedActor) {
    return this.authService.getAccountDetails(user.id);
  }

  @Patch('users/me')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Update profile and notification preferences' })
  updateProfile(
    @CurrentUser() user: AuthenticatedActor,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(user.id, dto);
  }

  @Post('users/me/close')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Close account while preserving audit/financial logs' })
  async closeAccount(
    @CurrentUser() user: AuthenticatedActor,
    @Body() dto: CloseAccountDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.closeAccount(user.id, dto);
    const cookieName = process.env.COOKIE_NAME || 'udaan_session';
    res.clearCookie(cookieName, { path: '/' });
    return result;
  }
}
