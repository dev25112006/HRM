import { Controller, Post, Body, Req, Res, Get, HttpException, HttpStatus, UnauthorizedException, GoneException } from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { Public } from './decorators/public.decorator';
import { IsEmail, IsIn, IsOptional, IsString, IsBoolean, MaxLength, MinLength } from 'class-validator';

type AuthCookieSameSite = 'lax' | 'strict' | 'none';

class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  password!: string;

  @IsOptional() @IsBoolean()
  rememberMe?: boolean;
}

class PasswordResetRequestDto {
  @IsEmail() email!: string;
}

class PasswordResetDto {
  @IsString() @MinLength(32) token!: string;
  @IsString() @MinLength(12) @MaxLength(1024) password!: string;
  @IsString() @MinLength(12) @MaxLength(1024) confirmPassword!: string;
}

class FirstLoginPasswordChangeDto {
  @IsString() @MinLength(1) @MaxLength(1024)
  currentPassword!: string;
  @IsString() @MinLength(12) @MaxLength(1024)
  password!: string;
  @IsString() @MinLength(12) @MaxLength(1024)
  confirmPassword!: string;
}

class DemoLoginDto {
  @IsString()
  @IsIn(['platform_admin', 'org_admin', 'hr_manager', 'employee'])
  role!: string;
}

class ActivateOrganizationInviteDto {
  @IsString() @MinLength(32)
  token!: string;

  @IsString() @MinLength(12) @MaxLength(1024)
  password!: string;
}

@Controller('auth')
@Public()
export class AuthController {
  private attempts = new Map<string, { count: number; resetAt: number }>();

  constructor(private readonly auth: AuthService) {}

  @Post('register')
  register() {
    throw new GoneException('PAID_CHECKOUT_REQUIRED');
  }

  private rateLimit(ip: string, scope = 'login') {
    const now = Date.now();
    const windowMs = 15 * 60 * 1000;
    const max = 10;
    const maxEntries = 10000;

    // Remove expired entries so the map cannot grow indefinitely.
    for (const [key, entry] of this.attempts) {
      if (entry.resetAt < now) this.attempts.delete(key);
    }

    // Bound memory usage if traffic comes from many distinct IPs.
    if (this.attempts.size >= maxEntries) {
      const oldestKey = this.attempts.keys().next().value;
      if (oldestKey) this.attempts.delete(oldestKey);
    }

    const key = `${scope}:${ip}`;
    const entry = this.attempts.get(key);
    if (!entry || entry.resetAt < now) {
      this.attempts.set(key, { count: 1, resetAt: now + windowMs });
      return;
    }
    if (entry.count >= max) {
      throw new HttpException('Too many login attempts', HttpStatus.TOO_MANY_REQUESTS);
    }
    entry.count += 1;
  }

  private setCookies(res: Response, accessToken: string, refreshToken: string, rememberMe = true) {
    // Production startup requires an explicit policy. Lax is appropriate for
    // the documented same-site app/API custom-domain topology; cross-site
    // cookies require None + Secure and may still be blocked by browser policy.
    const sameSite = this.cookieSameSite();
    res.cookie('access_token', accessToken, { ...this.cookieOptions('/', sameSite), ...(rememberMe ? { maxAge: 15 * 60 * 1000 } : {}) });
    // Refresh token path '/auth' ensures it's only sent to auth routes
    res.cookie('refresh_token', refreshToken, { ...this.cookieOptions('/auth', sameSite), ...(rememberMe ? { maxAge: 7 * 24 * 60 * 60 * 1000 } : {}) });
    res.cookie('remember_me', rememberMe ? '1' : '0', { ...this.cookieOptions('/auth', sameSite), ...(rememberMe ? { maxAge: 7 * 24 * 60 * 60 * 1000 } : {}) });
  }

  private cookieSameSite(): AuthCookieSameSite {
    return (process.env.AUTH_COOKIE_SAME_SITE as AuthCookieSameSite | undefined) ?? 'lax';
  }

  private cookieOptions(path: string, sameSite = this.cookieSameSite()) {
    return {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production' || sameSite === 'none',
      sameSite,
      path,
    } as const;
  }

  @Post('login')
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    this.rateLimit(ip);
    const result = await this.auth.login(dto.email, dto.password, {
      ipAddress: ip,
      userAgent: req.headers['user-agent'],
    });
    this.setCookies(res, result.accessToken, result.refreshToken, dto.rememberMe ?? true);
    return {
      user: result.user,
      organization: result.organization,
      role: result.role,
      permissions: result.permissions,
      mustChangePassword: result.mustChangePassword,
    };
  }

  @Post('password/forgot')
  async requestPasswordReset(@Body() dto: PasswordResetRequestDto, @Req() req: Request) {
    this.rateLimit(req.ip ?? req.socket.remoteAddress ?? 'unknown', 'password-reset-request');
    await this.auth.requestPasswordReset(dto.email, { ipAddress: req.ip, userAgent: req.headers['user-agent'] });
    return { accepted: true, message: 'If an active account exists and email delivery is configured, a secure reset link will be sent shortly.' };
  }

  @Post('password/reset')
  async resetPassword(@Body() dto: PasswordResetDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.rateLimit(req.ip ?? req.socket.remoteAddress ?? 'unknown', 'password-reset-complete');
    const result = await this.auth.resetPassword(dto.token, dto.password, dto.confirmPassword, { ipAddress: req.ip, userAgent: req.headers['user-agent'] });
    const sameSite = this.cookieSameSite();
    res.clearCookie('access_token', this.cookieOptions('/', sameSite));
    res.clearCookie('refresh_token', this.cookieOptions('/auth', sameSite));
    res.clearCookie('remember_me', this.cookieOptions('/auth', sameSite));
    return result;
  }

  @Post('password/change-first-login')
  async changeFirstLoginPassword(@Body() dto: FirstLoginPasswordChangeDto, @Req() req: Request) {
    const cookieToken = this.parseCookie(req.headers.cookie, 'access_token');
    const authHeader = req.headers.authorization;
    const bearer = typeof authHeader === 'string' && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const token = cookieToken ?? bearer;
    if (!token) throw new UnauthorizedException('Unauthenticated');
    return this.auth.changeInitialPassword(token, dto.currentPassword, dto.password, dto.confirmPassword, { ipAddress: req.ip, userAgent: req.headers['user-agent'] });
  }

  @Post('activate')
  async activateOrganizationInvite(@Body() dto: ActivateOrganizationInviteDto, @Req() req: Request) {
    this.rateLimit(req.ip ?? req.socket.remoteAddress ?? 'unknown');
    return this.auth.activateOrganizationInvite(dto.token, dto.password);
  }

  @Post('demo-login')
  async demoLogin(
    @Body() dto: DemoLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    this.rateLimit(ip);

    const result = await this.auth.demoLogin(dto.role, {
      ipAddress: ip,
      userAgent: req.headers['user-agent'],
      previousRefreshToken: this.parseCookie(
        req.headers.cookie,
        'refresh_token',
      ),
    });
    this.setCookies(res, result.accessToken, result.refreshToken);
    return {
      user: result.user,
      organization: result.organization,
      role: result.role,
      permissions: result.permissions,
    };
  }

  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = this.parseCookie(req.headers.cookie, 'refresh_token');
    if (!refreshToken) throw new UnauthorizedException('Missing refresh token');
    const result = await this.auth.refresh(refreshToken);
    const rememberMe = this.parseCookie(req.headers.cookie, 'remember_me') === '1';
    const sameSite = this.cookieSameSite();
    res.cookie('access_token', result.accessToken, { ...this.cookieOptions('/', sameSite), ...(rememberMe ? { maxAge: 15 * 60 * 1000 } : {}) });
    res.cookie('refresh_token', result.refreshToken, { ...this.cookieOptions('/auth', sameSite), ...(rememberMe ? { maxAge: 7 * 24 * 60 * 60 * 1000 } : {}) });
    res.cookie('remember_me', rememberMe ? '1' : '0', { ...this.cookieOptions('/auth', sameSite), ...(rememberMe ? { maxAge: 7 * 24 * 60 * 60 * 1000 } : {}) });
    return { ok: true };
  }

  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = this.parseCookie(req.headers.cookie, 'refresh_token');
    const accessToken = this.parseCookie(req.headers.cookie, 'access_token') ?? this.bearerToken(req);
    await this.auth.logout(refreshToken, accessToken);
    const sameSite = this.cookieSameSite();
    res.clearCookie('access_token', this.cookieOptions('/', sameSite));
    res.clearCookie('refresh_token', this.cookieOptions('/auth', sameSite));
    res.clearCookie('remember_me', this.cookieOptions('/auth', sameSite));
    return { ok: true };
  }

  @Get('me')
  async me(@Req() req: Request) {
    const token = this.parseCookie(req.headers.cookie, 'access_token');
    const authHeader = req.headers.authorization;
    const bearer = typeof authHeader === 'string' && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const accessToken = token ?? bearer ?? undefined;
    if (!accessToken) throw new UnauthorizedException('Unauthenticated');
    const payload = this.auth.verifyAccessToken(accessToken);
    if (!payload) throw new UnauthorizedException('Invalid token');
    return this.auth.me(payload);
  }

  private parseCookie(cookieHeader: string | undefined, name: string): string | undefined {
    if (!cookieHeader) return undefined;
    const match = cookieHeader.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${name}=`));
    return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
  }

  private bearerToken(req: Request): string | undefined {
    const authorization = req.headers.authorization;
    return typeof authorization === 'string' && authorization.startsWith('Bearer ')
      ? authorization.slice(7)
      : undefined;
  }
}
