import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsEmail, Length } from "class-validator";
import type { Request, Response } from "express";
import { config } from "../config.js";
import { CurrentUser, Public } from "./auth.guard.js";
import { AuthService, SESSION_COOKIE, type SessionUser } from "./auth.service.js";
import { LoginThrottle } from "./login-throttle.js";

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);
const lower = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim().toLowerCase() : value);

class LoginBody {
  @Transform(lower) @IsEmail({}, { message: "Tulis alamat email yang benar." })
  email: string;

  @Length(8, 100, { message: "Kata sandi minimal 8 karakter." })
  password: string;
}

class RegisterBody extends LoginBody {
  @Transform(trim) @Length(2, 80, { message: "Nama minimal 2 karakter." })
  name: string;
}

class PasswordBody {
  @Length(8, 100, { message: "Kata sandi minimal 8 karakter." })
  current: string;

  @Length(8, 100, { message: "Kata sandi baru minimal 8 karakter." })
  password: string;
}

@ApiTags("Akun")
@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public() @UseGuards(LoginThrottle) @Post("register")
  async register(@Body() body: RegisterBody, @Res({ passthrough: true }) response: Response) {
    const user = await this.auth.register(body.name, body.email, body.password);
    await this.signIn(user, response);
    return user;
  }

  @Public() @UseGuards(LoginThrottle) @HttpCode(200) @Post("login")
  async login(@Body() body: LoginBody, @Res({ passthrough: true }) response: Response) {
    const user = await this.auth.login(body.email, body.password);
    await this.signIn(user, response);
    return user;
  }

  @Public() @HttpCode(204) @Post("logout")
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.auth.endSession(request.cookies?.[SESSION_COOKIE]);
    response.clearCookie(SESSION_COOKIE, { path: "/" });
  }

  @Get("me")
  me(@CurrentUser() user: SessionUser) {
    return user;
  }

  /** Signs out every other device. */
  @UseGuards(LoginThrottle) @HttpCode(204) @Post("password")
  async changePassword(@CurrentUser() user: SessionUser, @Body() body: PasswordBody, @Res({ passthrough: true }) response: Response) {
    await this.auth.changePassword(user.id, body.current, body.password);
    await this.signIn(user, response);
  }

  private async signIn(user: { id: string }, response: Response) {
    const { token, expiresAt } = await this.auth.startSession(user.id);
    response.cookie(SESSION_COOKIE, token, {
      httpOnly: true, sameSite: "lax", secure: config.secureCookies, expires: expiresAt, path: "/",
    });
  }
}
