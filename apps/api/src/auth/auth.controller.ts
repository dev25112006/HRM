import { Controller, Post, Body, Req, Res, Get, HttpException, HttpStatus, UnauthorizedException } from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { Public } from './decorators/public.decorator';
import { IsEmail, IsString, MinLength } from 'class-validator';

class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}

@Controller('auth')
@Public()
export class AuthController {
  private attempts = new Map<string, { count: number; resetAt: number }>();

  constructor(private readonly auth: AuthService) {}

  private rateLimit(ip: string) {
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

    const entry = this.attempts.get(ip);
    if (!entry || entry.resetAt < now) {
      this.attempts.set(ip, { count: 1, resetAt: now + windowMs });
      return;
    }
    if (entry.count >= max) {
      throw new HttpException('Too many login attempts', HttpStatus.TOO_MANY_REQUESTS);
    }
    entry.count += 1;
  }

  private setCookies(res: Response, accessToken: string, refreshToken: string) {
    const secure = process.env.NODE_ENV === 'production';
    // Use 'strict' for access token in development, 'lax' for production
    // The path '/' ensures the cookie is sent for all app routes
    res.cookie('access_token', accessToken, {
      httpOnly: true,
      secure,
      sameSite: secure ? 'lax' : 'strict',
      path: '/',
      maxAge: 15 * 60 * 1000,
    });
    // Refresh token path '/auth' ensures it's only sent to auth routes
    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure,
      sameSite: secure ? 'lax' : 'strict',
      path: '/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  @Post('login')
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    this.rateLimit(ip);
    const result = await this.auth.login(dto.email, dto.password, {
      ipAddress: ip,
      userAgent: req.headers['user-agent'],
    });
    this.setCookies(res, result.accessToken, result.refreshToken);
    return {
      user: result.user,
      organization: result.organization,
      permissions: result.permissions,
    };
  }

  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = this.parseCookie(req.headers.cookie, 'refresh_token');
    if (!refreshToken) throw new UnauthorizedException('Missing refresh token');
    const result = await this.auth.refresh(refreshToken);
    const secure = process.env.NODE_ENV === 'production';
    res.cookie('access_token', result.accessToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: '/',
      maxAge: 15 * 60 * 1000,
    });
    res.cookie('refresh_token', result.refreshToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: '/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return { ok: true };
  }

  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = this.parseCookie(req.headers.cookie, 'refresh_token');
    await this.auth.logout(refreshToken);
    const secure = process.env.NODE_ENV === 'production';
    res.clearCookie('access_token', { path: '/', httpOnly: true, secure, sameSite: 'lax' });
    res.clearCookie('refresh_token', { path: '/auth', httpOnly: true, secure, sameSite: 'lax' });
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
}
